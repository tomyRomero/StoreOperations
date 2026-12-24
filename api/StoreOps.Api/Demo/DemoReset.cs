using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using StoreOps.Api.Data;
using StoreOps.Api.Data.Configurations;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Demo;

// Empties the demo's tables and fills them again: dotnet StoreOps.Api.dll reset-demo
//
// For a nightly job, because the sample orders are dated from the day they're made. Unlike the seed it never deletes
// or creates the database: a host's free plan can belong to that one database.
public static class DemoReset
{
    public const string Command = "reset-demo";
    public const string DatabaseName = "StoreOpsDemo";

    // The one role comes with the migrations, and the keys only open sign-in cookies
    private static readonly string[] KeptTables = ["AspNetRoles", "DataProtectionKeys"];

    public static async Task RunAsync(IServiceProvider services, CancellationToken ct = default)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        EnsureDemo(scope.ServiceProvider.GetRequiredService<DemoMode>(), db.Database.GetConnectionString());

        // Before anything is emptied: without a place for the pictures the store there was stays
        await DevSeeder.UploadImagesAsync(scope.ServiceProvider.GetRequiredService<ImageStorage>(), ct);

        // Migrating creates a database that isn't there. One that's already open is.
        await db.Database.OpenConnectionAsync(ct);
        await db.Database.MigrateAsync(ct);

        // In one transaction: a visitor may wait a moment, but never finds the store half filled
        await db.InTransactionAsync(async () =>
        {
            await db.Database.ExecuteSqlRawAsync(EmptyTables(db.Model.GetRelationalModel()), ct);
            db.StoreSettings.Add(StoreSettingsConfiguration.NewStore());
            await db.SaveChangesAsync(ct);
            await DevSeeder.FillAsync(db, users, ct);
            return true;
        }, ct);
    }

    public static void EnsureDemo(DemoMode demo, string? connectionString)
    {
        if (!demo.IsOn)
            throw new InvalidOperationException("Refusing to reset: Demo:Enabled is not true.");
        if (demo.WrongDatabase(connectionString) is { } wrong)
            throw new InvalidOperationException($"Refusing to reset: {wrong}");
    }

    // Ids start at 1 again, so a product keeps its address and a bag in someone's browser still fits. A table that never
    // had a row starts at 1 by itself, and would start at 0 after a reseed.
    private static string EmptyTables(IRelationalModel model) =>
        string.Join('\n', ChildrenFirst(model.Tables.Where(t => !KeptTables.Contains(t.Name))).Select(table =>
            $"""
             DELETE FROM [{table.Name}];
             IF EXISTS (SELECT 1 FROM sys.identity_columns WHERE object_id = OBJECT_ID('{table.Name}') AND last_value IS NOT NULL)
                 DBCC CHECKIDENT ('{table.Name}', RESEED, 0) WITH NO_INFOMSGS;
             """));

    // A row can't go while one in another table points at it
    private static IEnumerable<ITable> ChildrenFirst(IEnumerable<ITable> tables)
    {
        var left = tables.ToList();
        while (left.Count > 0)
        {
            var next = left.First(t => t.ReferencingForeignKeyConstraints.All(key => key.Table == t || !left.Contains(key.Table)));
            left.Remove(next);
            yield return next;
        }
    }
}
