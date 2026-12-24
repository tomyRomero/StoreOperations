using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Data;

public class DevSeederTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("Server=localhost,14330;Database=StoreOps")]
    [InlineData("Server=127.0.0.1,14330;Database=StoreOps_Test_1")]
    [InlineData("Server=tcp:localhost,14330;Database=storeops")]
    public void Seeding_is_allowed_on_a_local_storeops_database(string connectionString)
    {
        DevSeeder.EnsureSafeTarget(connectionString, "http://localhost:9090");
    }

    [Theory]
    [InlineData("Server=tcp:storeops.database.windows.net,1433;Database=StoreOps")]
    [InlineData("Server=192.168.1.20,14330;Database=StoreOps")]
    // Another app's database on this machine
    [InlineData("Server=localhost,1433;Database=OtherApp")]
    [InlineData("Server=localhost,14330;Database=master")]
    // A picture store that isn't here, and Amazon's own, which has no address
    [InlineData("Server=localhost,14330;Database=StoreOps", "https://pictures.example.test")]
    [InlineData("Server=localhost,14330;Database=StoreOps", null)]
    public void Seeding_is_refused_anywhere_else(string connectionString, string? storageUrl = "http://localhost:9090")
    {
        var error = Assert.Throws<InvalidOperationException>(() => DevSeeder.EnsureSafeTarget(connectionString, storageUrl));
        Assert.StartsWith("Refusing to seed", error.Message);
    }

    [Fact]
    public async Task Seeding_builds_the_demo_store_and_can_be_repeated()
    {
        await DevSeeder.RunAsync(api.Factory.Services, Ct);
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var firstRun = await db.Orders.OrderBy(o => o.Id).Select(o => new { o.OrderNumber, o.Status, o.TotalCents, o.PlacedAtUtc }).ToListAsync(Ct);

        await DevSeeder.RunAsync(api.Factory.Services, Ct);

        Assert.Equal(firstRun, await db.Orders.OrderBy(o => o.Id).Select(o => new { o.OrderNumber, o.Status, o.TotalCents, o.PlacedAtUtc }).ToListAsync(Ct));
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        Assert.Equal(6, await db.Categories.CountAsync(Ct));
        Assert.Equal(40, await db.Products.CountAsync(Ct));
        Assert.Equal(6, await db.Products.CountAsync(p => p.Variants.Any(v => v.CompareAtPriceCents != null), Ct));
        Assert.Equal(2, await db.CartItems.CountAsync(Ct));

        // Spread over its variants, a product's stock is still what it was, and each color has its own photo
        var sweater = await db.Products.Include(p => p.Variants).SingleAsync(p => p.Name == "Cable sweater", Ct);
        Assert.Equal(15, sweater.Variants.Count);
        Assert.Equal(48, sweater.Variants.Sum(v => v.Stock));
        Assert.StartsWith("seed/products/sweater-navy-", sweater.Variants.Single(v => v.Name == "Navy, M").ImageKey);
        Assert.Matches("^seed/products/sweater-[0-9a-f]{8}.webp$", sweater.Variants.Single(v => v.Name == "Oat, M").ImageKey);

        // One photo for each color, in a light of its own, and three that every color shows
        var photos = await db.ProductPhotos.Where(p => p.ProductId == sweater.Id).ToListAsync(Ct);
        var colorKeys = sweater.Variants.Select(v => v.ImageKey).Distinct().ToList();
        Assert.Equal(3, photos.Where(p => colorKeys.Contains(p.ImageKey)).Select(p => p.Light).Distinct().Count());
        Assert.Equal(3, photos.Count(p => !colorKeys.Contains(p.ImageKey)));

        // What a category asks for, at least two of its products have
        var asked = await db.CategoryFacts
            .Select(f => new { f.Name, Products = db.Products.Count(p => p.CategoryId == f.CategoryId && p.Facts.Any(x => x.Name == f.Name)) })
            .ToListAsync(Ct);
        Assert.All(asked, fact => Assert.True(fact.Products >= 2, $"{fact.Products} products have {fact.Name}"));

        var settings = await db.StoreSettings.SingleAsync(Ct);
        Assert.Equal(7500, settings.FreeShippingThresholdCents);
        Assert.Equal((short)1, settings.DispatchDays);

        var admin = await users.FindByEmailAsync("admin@example.test");
        var customer = await users.FindByEmailAsync(DevSeeder.CustomerEmail);
        Assert.NotNull(admin);
        Assert.NotNull(customer);
        Assert.True(await users.IsInRoleAsync(admin, Roles.Admin));
        Assert.False(await users.IsInRoleAsync(customer, Roles.Admin));
        Assert.True(await users.CheckPasswordAsync(customer, DevSeeder.DemoPassword));

        // Every photo of the products, the categories and the home page was uploaded to storage, under a key made from its content
        var images = scope.ServiceProvider.GetRequiredService<ImageStorage>();
        List<string> imageKeys =
        [
            .. await db.ProductPhotos.Select(p => p.ImageKey).Concat(db.Categories.Select(c => c.ImageKey)).ToListAsync(Ct),
            settings.HeroImageKey!, settings.HeroImageDarkKey!, settings.HeroTallImageKey!, settings.HeroTallImageDarkKey!,
        ];
        Assert.Equal(176 + 6 + 4, imageKeys.Count);
        foreach (var key in imageKeys)
        {
            var image = await images.GetAsync(key, Ct);
            Assert.True(image is not null, $"{key} was not uploaded");
            Assert.Contains($"-{Convert.ToHexStringLower(await SHA256.HashDataAsync(image.Content, Ct))[..8]}.", key);
        }
    }

    // As if the store had taken and handled them itself
    [Fact]
    public async Task The_demo_orders_add_up_and_nothing_in_them_lies_ahead()
    {
        await api.SeedDemoStoreAsync();
        await using var db = api.CreateContext();
        var settings = await db.StoreSettings.SingleAsync(Ct);
        var orders = await db.Orders
            .Include(o => o.User).Include(o => o.StatusHistory).Include(o => o.Lines).ThenInclude(l => l.Variant.Product)
            .AsSplitQuery()
            .ToListAsync(Ct);

        Assert.Equal(Enum.GetValues<OrderStatus>(), orders.Select(o => o.Status).Distinct().Order());
        Assert.Contains(orders, o => o.Status == OrderStatus.Delivered && o.RefundedCents > 0);
        Assert.All(orders, o =>
        {
            Assert.Equal(o.Lines.Sum(l => l.LineTotalCents), o.SubtotalCents);
            Assert.Equal(o.SubtotalCents >= settings.FreeShippingThresholdCents ? 0 : settings.ShippingFlatRateCents, o.ShippingCents);
            Assert.All(o.Lines, l => Assert.True(l.Variant.Product.CreatedAtUtc < o.PlacedAtUtc && l.UnitPriceCents == l.Variant.PriceCents));

            var steps = o.StatusHistory.OrderBy(h => h.Id).ToList();
            Assert.Equal(steps.OrderBy(h => h.ChangedAtUtc), steps);
            Assert.Equal(o.PlacedAtUtc, steps[0].ChangedAtUtc);
            Assert.Equal(o.Status, steps[^1].Status);
            Assert.True(steps[^1].ChangedAtUtc < DateTime.UtcNow);
            Assert.Equal(steps.Any(h => h.Status == OrderStatus.Shipped), o.TrackingNumber is not null);

            var givenBack = o.Status is OrderStatus.Cancelled or OrderStatus.Refunded;
            Assert.Equal(givenBack, o.UnrefundedCents == 0);
            Assert.True(o.User is null || o.User.CreatedAtUtc < o.PlacedAtUtc);
        });
        Assert.False(await db.EmailOutbox.AnyAsync(Ct));
    }
}
