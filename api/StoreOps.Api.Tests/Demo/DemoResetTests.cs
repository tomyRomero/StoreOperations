using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using StoreOps.Api.Data;
using StoreOps.Api.Demo;
using StoreOps.Api.Domain;
using StoreOps.Api.Emails;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Demo;

public class DemoResetTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(false, "Server=localhost;Database=StoreOpsDemo")]
    [InlineData(true, "Server=localhost;Database=StoreOps")]
    [InlineData(true, "Server=localhost;Database=storeopsdemo")]
    [InlineData(true, "Server=localhost;Database=StoreOpsDemo2")]
    [InlineData(true, "Server=localhost")]
    public void It_refuses_any_other_database_and_a_store_that_is_no_demo(bool isOn, string connectionString)
    {
        var error = Assert.Throws<InvalidOperationException>(() => DemoReset.EnsureDemo(new DemoMode(isOn), connectionString));
        Assert.StartsWith("Refusing to reset", error.Message);
    }

    [Theory]
    [InlineData(true, "StoreOps")]
    [InlineData(false, "StoreOpsDemo")]
    [InlineData(false, "storeopsdemo")]
    public async Task The_api_doesnt_start_when_the_setting_and_the_database_dont_belong_together(bool isOn, string database)
    {
        await using var store = InProduction(isOn, database);

        var error = Assert.ThrowsAny<Exception>(() => store.CreateClient());

        Assert.Contains($"The API can't start: Demo:Enabled is {(isOn ? "true" : "not true")}", error.ToString());
    }

    [Fact]
    public async Task It_starts_in_production_without_email_and_sends_none()
    {
        await using var admin = api.CreateContext();
        await CreateDatabaseAsync(admin);
        await using var demo = InProduction(isOn: true, DemoReset.DatabaseName);

        Assert.Equal(HttpStatusCode.OK, (await demo.CreateClient().GetAsync("/health", Ct)).StatusCode);
        Assert.False(demo.Services.GetRequiredService<IOptions<EmailOptions>>().Value.SendInBackground);
    }

    [Fact]
    public async Task It_fills_the_tables_as_the_seed_does_in_the_database_that_is_there()
    {
        await using var demo = Store(isOn: true, DemoReset.DatabaseName);
        await using var seeded = api.CreateContext();
        await CreateDatabaseAsync(seeded);
        var createdAt = await CreatedAtAsync(seeded);
        await api.SeedDemoStoreAsync();
        var expected = await ContentsAsync(seeded);

        await DemoReset.RunAsync(demo.Services, Ct);
        await using var scope = demo.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.Equal(expected, await ContentsAsync(db));

        // What a day of visitors leaves behind
        db.LoginAttemptCounts.Add(new LoginAttemptCount { EmailHash = new string('a', 64), EndsAtUtc = DateTime.UtcNow });
        await db.SaveChangesAsync(Ct);
        await db.CartItems.ExecuteDeleteAsync(Ct);
        await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.AccentColor, "#0E7C5A"), Ct);

        await DemoReset.RunAsync(demo.Services, Ct);
        Assert.Equal(expected, await ContentsAsync(db));
        Assert.Equal(createdAt, await CreatedAtAsync(seeded));
    }

    private WebApplicationFactory<Program> Store(bool isOn, string database) =>
        api.Factory.WithWebHostBuilder(builder => builder
            .UseSetting("Demo:Enabled", isOn.ToString())
            .UseSetting("ConnectionStrings:Database",
                new SqlConnectionStringBuilder(api.ConnectionString) { InitialCatalog = database }.ConnectionString));

    private WebApplicationFactory<Program> InProduction(bool isOn, string database) =>
        Store(isOn, database).WithWebHostBuilder(builder =>
        {
            builder
                .UseEnvironment("Production")
                .UseSetting("Site:PublicUrl", "https://store.example")
                .UseSetting("ForwardedHeaders:KnownNetworks:0", "127.0.0.1/32")
                .UseSetting("Email:SendInBackground", "true");
            // The demo starts without these
            if (!isOn)
                builder.UseSetting("Email:Host", "smtp.example").UseSetting("Email:FromAddress", "orders@store.example");
        });

    private static Task CreateDatabaseAsync(AppDbContext db)
    {
        var create = $"IF DB_ID('{DemoReset.DatabaseName}') IS NULL CREATE DATABASE [{DemoReset.DatabaseName}]";
        return db.Database.ExecuteSqlRawAsync(create, Ct);
    }

    // The rows of every table, and what shows whether they're the same ones with the same ids
    private static async Task<List<string>> ContentsAsync(AppDbContext db)
    {
        List<string> contents = [];
        foreach (var table in db.Model.GetRelationalModel().Tables.Select(t => t.Name).Where(name => name != "DataProtectionKeys").Order())
        {
            var count = $"SELECT COUNT(*) AS Value FROM [{table}]";
            contents.Add($"{table}: {await db.Database.SqlQueryRaw<int>(count).SingleAsync(Ct)}");
        }

        contents.AddRange(await db.Orders.OrderBy(o => o.Id).Select(o => $"{o.Id} {o.OrderNumber} {o.UserId} {o.Status} {o.TotalCents} {o.PlacedAtUtc}").ToListAsync(Ct));
        contents.AddRange(await db.ProductVariants.OrderBy(v => v.Id).Select(v => $"{v.Id} {v.ProductId} {v.Name} {v.Stock}").ToListAsync(Ct));
        var settings = await db.StoreSettings.AsNoTracking().SingleAsync(Ct);
        contents.Add($"{settings.StoreName} {settings.Theme} {settings.AccentColor} {settings.HeroImageKey}");
        return contents;
    }

    private static Task<DateTime> CreatedAtAsync(AppDbContext db)
    {
        var created = $"SELECT create_date AS Value FROM sys.databases WHERE name = '{DemoReset.DatabaseName}'";
        return db.Database.SqlQueryRaw<DateTime>(created).SingleAsync(Ct);
    }
}
