using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using StoreOps.Api.Domain;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Data;

// The rules SQL Server enforces on its own, so no bug in application code can break them.
// Each test tries to break one rule directly and expects the database to refuse.
public class DatabaseRulesTests(DatabaseFixture database, SqlServerFixture sql) : IClassFixture<DatabaseFixture>
{
    private static readonly PostalAddress Address = new("Test Customer", "1 Test Street", null, "Springfield", "IL", "12345", "US");

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Stock_can_never_go_negative()
    {
        var product = await AddProductAsync(stock: 1);
        await using var db = database.CreateContext();

        // Taking more than is left, as a write that forgot to check the stock would
        var error = await SqlErrorAsync(() => db.ProductVariants
            .Where(v => v.ProductId == product.Id)
            .ExecuteUpdateAsync(set => set.SetProperty(v => v.Stock, v => v.Stock - 2), Ct));
        Assert.Contains("CK_ProductVariants_Stock", error.Message);
    }

    [Fact]
    public async Task A_deal_must_be_cheaper_than_the_regular_price()
    {
        var product = await AddProductAsync(priceCents: 1000);
        await using var db = database.CreateContext();
        db.Attach(product);

        product.Variants[0].CompareAtPriceCents = 1000;

        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("CK_ProductVariants_CompareAtPrice", error.Message);
    }

    [Fact]
    public async Task A_product_has_each_combination_once()
    {
        var product = await AddProductAsync();
        await using var db = database.CreateContext();

        // Without options there is one combination, the empty one. The same rule keeps a second "Oat, M" out.
        db.ProductVariants.Add(new ProductVariant { ProductId = product.Id, PriceCents = 500 });
        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("UX_ProductVariants_ProductId_Name_Active", error.Message);

        // An archived one has left the product, so it's not in the way
        db.ChangeTracker.Clear();
        db.ProductVariants.Add(new ProductVariant { ProductId = product.Id, PriceCents = 500, ArchivedAtUtc = DateTime.UtcNow });
        await db.SaveChangesAsync(Ct);
    }

    [Fact]
    public async Task A_variants_value_belongs_to_the_option_it_answers()
    {
        var product = await AddProductAsync();
        await using var db = database.CreateContext();
        var size = new ProductOption { ProductId = product.Id, Name = "Size", Values = [new() { Name = "M" }] };
        var color = new ProductOption { ProductId = product.Id, Name = "Color", Values = [new() { Name = "Oat" }] };
        db.ProductOptions.AddRange(size, color);
        await db.SaveChangesAsync(Ct);

        var error = await SqlErrorAsync(() => db.Database.ExecuteSqlAsync(
            $"INSERT INTO ProductVariantValues (VariantId, OptionId, ValueId) VALUES ({product.Variants[0].Id}, {size.Id}, {color.Values[0].Id})", Ct));

        Assert.Contains("FK_ProductVariantValues_ProductOptionValues", error.Message);
    }

    // Everything a store had before its products came in variants: what's in bags, what's quoted, what sold
    [Fact]
    public async Task Products_become_variants_without_losing_a_line()
    {
        var before = new DatabaseFixture(sql);
        await using var db = before.CreateContext();
        await db.GetService<IMigrator>().MigrateAsync("AddLoginAttemptsAndNewsletterHash", Ct);
        await db.Database.ExecuteSqlRawAsync("""
            INSERT INTO AspNetUsers (UserName, Email, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
                VALUES ('shopper', 'shopper@example.test', 1, 0, 0, 1, 0);
            INSERT INTO Categories (Name, ImageKey) VALUES ('Paint', 'seed/categories/paint.png');
            INSERT INTO Products (CategoryId, Name, Description, PriceCents, CompareAtPriceCents, DealDescription, Stock, ImageKey, ArchivedAtUtc) VALUES
                (1, 'Gone', 'A', 100, NULL, NULL, 0, 'seed/products/a.png', SYSUTCDATETIME()),
                (1, 'Never sold', 'B', 200, NULL, NULL, 2, 'seed/products/b.png', NULL),
                (1, 'On a deal', 'C', 300, 400, 'Spring', 3, 'seed/products/c.png', NULL);
            DELETE FROM Products WHERE Name = 'Never sold';
            INSERT INTO CartItems (UserId, ProductId, Quantity) VALUES (1, 3, 2);
            INSERT INTO Checkouts (UserId, Email, Status, StripePaymentIntentId, StripeTaxCalculationId, SubtotalCents, ShippingCents, TaxCents, TotalCents,
                    ShipRecipientName, ShipLine1, ShipCity, ShipCountryCode)
                VALUES (1, 'shopper@example.test', 'Open', 'pi_1', 'taxcalc_1', 600, 0, 0, 600, 'Shopper', '1 Test Street', 'Springfield', 'US');
            INSERT INTO CheckoutLines (CheckoutId, ProductId, ProductName, UnitPriceCents, ImageKey, Quantity) VALUES (1, 3, 'On a deal', 300, 'seed/products/c.png', 2);
            INSERT INTO Orders (OrderNumber, UserId, Email, Status, StripePaymentIntentId, StripeTaxCalculationId, SubtotalCents, ShippingCents, TaxCents, TotalCents,
                    ShipRecipientName, ShipLine1, ShipCity, ShipCountryCode)
                VALUES ('AAAA2222', 1, 'shopper@example.test', 'Pending', 'pi_2', 'taxcalc_2', 500, 0, 0, 500, 'Shopper', '1 Test Street', 'Springfield', 'US');
            INSERT INTO OrderLines (OrderId, ProductId, ProductName, UnitPriceCents, ImageKey, Quantity) VALUES
                (1, 1, 'Gone', 100, 'seed/products/a.png', 2), (1, 3, 'On a deal', 300, 'seed/products/c.png', 1);
            """, Ct);

        await db.Database.MigrateAsync(Ct);

        // Each product has one variant with its own id, price, deal and stock, and its picture as its first photo
        Assert.Equal(
            [(1, 1, "", 100, null, 0), (3, 3, "", 300, 400, 3)],
            (await db.ProductVariants.OrderBy(v => v.Id).ToListAsync(Ct))
                .Select(v => (v.Id, v.ProductId, v.Name, v.PriceCents, v.CompareAtPriceCents, v.Stock)));
        Assert.Equal(
            [(1, "seed/products/a.png"), (3, "seed/products/c.png")],
            (await db.ProductPhotos.OrderBy(p => p.ProductId).ToListAsync(Ct)).Select(p => (p.ProductId, p.ImageKey)));
        var products = await db.Products.OrderBy(p => p.Id).ToListAsync(Ct);
        Assert.Equal([null, "Spring"], products.Select(p => p.DealDescription));
        Assert.Equal([true, false], products.Select(p => p.ArchivedAtUtc is not null));

        Assert.Equal((3, 2), await db.CartItems.Select(i => ValueTuple.Create(i.VariantId, i.Quantity)).SingleAsync(Ct));
        var quoted = await db.CheckoutLines.SingleAsync(Ct);
        Assert.Equal((3, "On a deal", "", 600), (quoted.VariantId, quoted.ProductName, quoted.VariantName, quoted.LineTotalCents));
        Assert.Equal(
            [(1, "Gone", "", 200), (3, "On a deal", "", 300)],
            (await db.OrderLines.OrderBy(l => l.VariantId).ToListAsync(Ct)).Select(l => (l.VariantId, l.ProductName, l.VariantName, l.LineTotalCents)));

        // The next variant gets an id of its own
        var added = db.ProductVariants.Add(new ProductVariant { ProductId = 3, Name = "Large", PriceCents = 500 }).Entity;
        await db.SaveChangesAsync(Ct);
        Assert.Equal(4, added.Id);
    }

    [Fact]
    public async Task A_category_that_has_products_cannot_be_deleted()
    {
        var product = await AddProductAsync();
        await using var db = database.CreateContext();

        var error = await SqlErrorAsync(() => db.Categories.Where(c => c.Id == product.CategoryId).ExecuteDeleteAsync(Ct));
        Assert.Contains("FK_Products_Categories_CategoryId", error.Message);
    }

    [Fact]
    public async Task A_payment_can_create_only_one_order()
    {
        var user = await AddUserAsync();
        var product = await AddProductAsync();
        var paymentIntentId = $"pi_{Guid.NewGuid():N}";

        await using (var db = database.CreateContext())
        {
            db.Orders.Add(NewOrder(user.Id, product.Variants[0].Id, paymentIntentId));
            await db.SaveChangesAsync(Ct);
        }

        // What a retried Stripe webhook would try
        await using (var db = database.CreateContext())
        {
            db.Orders.Add(NewOrder(user.Id, product.Variants[0].Id, paymentIntentId));
            var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
            Assert.Contains("UX_Orders_StripePaymentIntentId", error.Message);
        }
    }

    [Fact]
    public async Task Every_order_belongs_to_an_account_or_has_a_private_link()
    {
        var product = await AddProductAsync();
        await using var db = database.CreateContext();

        db.Orders.Add(NewOrder(userId: null, product.Variants[0].Id));

        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("CK_Orders_Reachable", error.Message);
    }

    [Fact]
    public async Task A_checkout_is_a_customers_or_a_guests_never_both()
    {
        var user = await AddUserAsync();
        await using var db = database.CreateContext();

        var both = NewCheckout(user.Id, CheckoutStatus.Open);
        both.GuestKey = new string('a', 48);
        db.Checkouts.Add(both);

        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("CK_Checkouts_Owner", error.Message);
    }

    [Fact]
    public async Task Order_totals_must_add_up()
    {
        var user = await AddUserAsync();
        var product = await AddProductAsync();
        await using var db = database.CreateContext();

        var order = NewOrder(user.Id, product.Variants[0].Id);
        order.TotalCents -= 1;
        db.Orders.Add(order);

        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("CK_Orders_Amounts", error.Message);
    }

    [Fact]
    public async Task A_customer_has_at_most_one_default_address()
    {
        var user = await AddUserAsync();
        await using var db = database.CreateContext();

        db.UserAddresses.Add(new UserAddress { UserId = user.Id, Address = Address, IsDefault = true });
        db.UserAddresses.Add(new UserAddress { UserId = user.Id, Address = Address, IsDefault = false });
        await db.SaveChangesAsync(Ct);

        db.UserAddresses.Add(new UserAddress { UserId = user.Id, Address = Address, IsDefault = true });
        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("UX_UserAddresses_UserId_Default", error.Message);
    }

    [Fact]
    public async Task A_customer_has_at_most_one_open_checkout()
    {
        var user = await AddUserAsync();
        await using var db = database.CreateContext();

        // A completed checkout doesn't count, so the customer can start a new one
        db.Checkouts.Add(NewCheckout(user.Id, CheckoutStatus.Completed));
        db.Checkouts.Add(NewCheckout(user.Id, CheckoutStatus.Open));
        await db.SaveChangesAsync(Ct);

        db.Checkouts.Add(NewCheckout(user.Id, CheckoutStatus.Open));
        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("UX_Checkouts_UserId_Open", error.Message);
    }

    [Fact]
    public async Task Each_email_belongs_to_one_account_whatever_its_case()
    {
        var email = $"{Guid.NewGuid():N}@example.test";
        await AddUserAsync(email.ToLowerInvariant());

        var error = await SqlErrorAsync(() => AddUserAsync(email.ToUpperInvariant()));
        Assert.Contains("EmailIndex", error.Message);
    }

    [Fact]
    public async Task There_is_only_ever_one_settings_row()
    {
        await using var db = database.CreateContext();

        db.StoreSettings.Add(new StoreSettings { Id = 2, StoreName = "Second store", TimeZoneId = "UTC" });

        var error = await SqlErrorAsync(() => db.SaveChangesAsync(Ct));
        Assert.Contains("CK_StoreSettings_Singleton", error.Message);
    }

    // What a store that has never been set up runs on
    [Fact]
    public async Task A_new_store_starts_from_the_migrations_defaults()
    {
        await using var db = database.CreateContext();

        var settings = await db.StoreSettings.SingleAsync(Ct);

        Assert.Equal("My store", settings.StoreName);
        Assert.Equal(1000, settings.ShippingFlatRateCents);
        Assert.Null(settings.FreeShippingThresholdCents);
        Assert.Equal(ReturnPolicy.NoReturns, settings.ReturnPolicy);
        Assert.True(settings.GuestCheckout);
        Assert.Equal(StorefrontTheme.NightStudio, settings.Theme);
        Assert.Equal([HomeSection.Categories, HomeSection.NewIn, HomeSection.Newsletter], settings.HomeSections);
        Assert.Null(settings.HeroHeadline);
    }

    [Fact]
    public async Task Times_are_utc_going_in_and_coming_out()
    {
        var user = await AddUserAsync();
        var product = await AddProductAsync();

        await using (var db = database.CreateContext())
        {
            var localTime = NewOrder(user.Id, product.Variants[0].Id);
            localTime.PlacedAtUtc = DateTime.Now;
            db.Orders.Add(localTime);

            var error = await Assert.ThrowsAnyAsync<Exception>(() => db.SaveChangesAsync(Ct));
            Assert.Contains("Expected a UTC time", error.ToString());
        }

        await using (var db = database.CreateContext())
        {
            var saved = await db.Products.SingleAsync(p => p.Id == product.Id, Ct);
            Assert.Equal(DateTimeKind.Utc, saved.CreatedAtUtc.Kind);
        }
    }

    [Fact]
    public async Task The_migrations_match_the_model()
    {
        await using var db = database.CreateContext();

        // Fails when someone changes an entity or configuration without adding a migration
        Assert.False(db.Database.HasPendingModelChanges());
    }

    private async Task<Product> AddProductAsync(int stock = 10, int priceCents = 1000)
    {
        await using var db = database.CreateContext();
        var product = new Product
        {
            Category = new Category { Name = $"Category {Guid.NewGuid():N}", ImageKey = "test/category.jpg" },
            Name = $"Product {Guid.NewGuid():N}",
            Description = "A test product",
            Photos = [new ProductPhoto { ImageKey = "test/product.jpg" }],
            Variants = [new ProductVariant { PriceCents = priceCents, Stock = stock }],
        };
        db.Products.Add(product);
        await db.SaveChangesAsync(Ct);
        return product;
    }

    private async Task<ApplicationUser> AddUserAsync(string? email = null)
    {
        email ??= $"{Guid.NewGuid():N}@example.test";
        await using var db = database.CreateContext();
        var user = new ApplicationUser
        {
            UserName = $"user-{Guid.NewGuid():N}",
            NormalizedUserName = $"USER-{Guid.NewGuid():N}",
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            SecurityStamp = Guid.NewGuid().ToString(),
        };
        db.Users.Add(user);
        await db.SaveChangesAsync(Ct);
        return user;
    }

    private static Order NewOrder(int? userId, int variantId, string? paymentIntentId = null) => new()
    {
        OrderNumber = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant(),
        UserId = userId,
        Email = "test@example.test",
        ShipTo = Address,
        SubtotalCents = 2000,
        ShippingCents = 1000,
        TaxCents = 150,
        TotalCents = 3150,
        StripePaymentIntentId = paymentIntentId ?? $"pi_{Guid.NewGuid():N}",
        StripeTaxCalculationId = "taxcalc_test",
        PlacedAtUtc = DateTime.UtcNow,
        Lines = [new OrderLine { VariantId = variantId, ProductName = "Test", VariantName = "", UnitPriceCents = 1000, ImageKey = "test.jpg", Quantity = 2 }],
    };

    private static Checkout NewCheckout(int userId, CheckoutStatus status) => new()
    {
        UserId = userId,
        Email = "test@example.test",
        Status = status,
        CompletedAtUtc = status == CheckoutStatus.Completed ? DateTime.UtcNow : null,
        StripePaymentIntentId = $"pi_{Guid.NewGuid():N}",
        StripeTaxCalculationId = "taxcalc_test",
        ShipTo = Address,
        SubtotalCents = 2000,
        ShippingCents = 1000,
        TaxCents = 0,
        TotalCents = 3000,
    };

    // The SQL Server error behind a failed write, whether EF wrapped it or not
    private static async Task<SqlException> SqlErrorAsync(Func<Task> write)
    {
        var exception = await Assert.ThrowsAnyAsync<Exception>(write);
        var sqlError = exception as SqlException ?? exception.InnerException as SqlException;
        Assert.NotNull(sqlError);
        return sqlError;
    }
}
