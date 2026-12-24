using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Catalog.Models;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Data.Configurations;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Catalog.Services;

// Every change is written to the activity feed in the same transaction as the change itself
public sealed class CategoryAdminService(AppDbContext db, ImageStorage images, TimeProvider clock)
{
    // Filter and sort before this projection: EF can't sort by a property of a record built by its constructor
    private static readonly Expression<Func<Category, AdminCategoryResponse>> ToResponse = c => new AdminCategoryResponse(
        c.Id, c.Name, c.Line, c.ImageKey, ImageKeys.UrlFor(c.ImageKey),
        c.Facts.OrderBy(f => f.Position).Select(f => f.Name).ToList(),
        c.Products.Count(p => p.ArchivedAtUtc == null),
        !c.Products.Any(),
        c.RowVersion);

    public async Task<IReadOnlyList<AdminCategoryResponse>> ListAsync(CancellationToken ct) =>
        await db.Categories.OrderBy(c => c.Name).Select(ToResponse).ToListAsync(ct);

    public async Task<AdminCategoryResponse?> GetAsync(int id, CancellationToken ct) =>
        await db.Categories.Where(c => c.Id == id).Select(ToResponse).SingleOrDefaultAsync(ct);

    public async Task<(AdminCategoryResponse? Category, ApiError? Error)> CreateAsync(
        CategoryRequest request, int adminId, CancellationToken ct)
    {
        var name = request.Name.Trim();
        var facts = FactsIn(request);
        if (await CheckAsync(name, facts, request.ImageKey, currentId: null, currentImageKey: null, ct) is { } error)
            return (null, error);

        int id;
        try
        {
            id = await db.InTransactionAsync(async () =>
            {
                var category = new Category { Name = name, Line = LineIn(request), ImageKey = request.ImageKey, Facts = InOrder(facts) };
                db.Categories.Add(category);
                await db.SaveChangesAsync(ct);

                db.ActivityLog.Add(Activity.Entry(
                    ActivityAction.CategoryCreated, ActivityEntity.Category, category.Id, adminId, new { name }, clock));
                await db.SaveChangesAsync(ct);
                return category.Id;
            }, ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            // Created by someone else a moment ago
            return (null, CatalogErrors.CategoryExists);
        }

        return (await GetAsync(id, ct), null);
    }

    public async Task<(AdminCategoryResponse? Category, ApiError? Error)> UpdateAsync(
        int id, UpdateCategoryRequest request, int adminId, CancellationToken ct)
    {
        var current = await db.Categories.AsNoTracking().SingleOrDefaultAsync(c => c.Id == id, ct);
        if (current is null)
            return (null, ApiError.NotFound);
        if (!current.RowVersion.AsSpan().SequenceEqual(request.RowVersion))
            return (null, CatalogErrors.EditConflict);

        var name = request.Name.Trim();
        var facts = FactsIn(request);
        if (await CheckAsync(name, facts, request.ImageKey, id, current.ImageKey, ct) is { } error)
            return (null, error);

        try
        {
            var found = await db.InTransactionAsync(async () =>
            {
                if (await db.Categories.SingleOrDefaultAsync(c => c.Id == id, ct) is not { } category)
                    return false;
                // Checked again by the save, in case another admin saves in between. The name counts as changed so
                // that new facts alone bring a new version too.
                var entry = db.Entry(category);
                entry.Property(c => c.RowVersion).OriginalValue = request.RowVersion;

                // The old facts go first: a name is its row's key, and EF takes one that's only spelled
                // differently for the same row
                await db.CategoryFacts.Where(f => f.CategoryId == id).ExecuteDeleteAsync(ct);
                var previousName = category.Name;
                category.Name = name;
                entry.Property(c => c.Name).IsModified = true;
                category.Line = LineIn(request);
                category.ImageKey = request.ImageKey;
                category.Facts = InOrder(facts);
                db.ActivityLog.Add(Activity.Entry(
                    ActivityAction.CategoryUpdated, ActivityEntity.Category, id, adminId, new { name, previousName }, clock));
                await db.SaveChangesAsync(ct);
                return true;
            }, ct);
            if (!found)
                return (null, ApiError.NotFound);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation("UX_Categories_Name"))
        {
            return (null, CatalogErrors.CategoryExists);
        }
        catch (DbUpdateException exception) when (exception is DbUpdateConcurrencyException || exception.IsUniqueViolation())
        {
            // Another admin changed it a moment ago
            return (null, CatalogErrors.EditConflict);
        }

        return (await GetAsync(id, ct), null);
    }

    public async Task<ApiError?> DeleteAsync(int id, int adminId, CancellationToken ct)
    {
        var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (category is null)
            return ApiError.NotFound;

        if (await db.Products.AnyAsync(p => p.CategoryId == id, ct))
            return CatalogErrors.CategoryInUse;

        db.Categories.Remove(category);
        db.ActivityLog.Add(Activity.Entry(
            ActivityAction.CategoryDeleted, ActivityEntity.Category, id, adminId, new { name = category.Name }, clock));

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.IsForeignKeyViolation())
        {
            // A product was added to it a moment ago
            return CatalogErrors.CategoryInUse;
        }

        return null;
    }

    private static string? LineIn(CategoryRequest request) => string.IsNullOrWhiteSpace(request.Line) ? null : request.Line.Trim();

    private static List<string> FactsIn(CategoryRequest request) => request.Facts.Select(name => name?.Trim() ?? "").ToList();

    private static List<CategoryFact> InOrder(List<string> names) =>
        names.Select((name, i) => new CategoryFact { Name = name, Position = i }).ToList();

    // Friendly checks before saving. The unique index still decides a race between two admins.
    private async Task<ApiError?> CheckAsync(
        string name, List<string> facts, string imageKey, int? currentId, string? currentImageKey, CancellationToken ct)
    {
        if (facts.FindIndex(f => f.Length is 0 or > CategoryFactConfiguration.NameLength || f.Contains(':')) is >= 0 and var wrong)
            return CatalogErrors.NotAFactName($"facts[{wrong}]");
        if (VariantRules.RepeatIn(facts) is >= 0 and var twice)
            return CatalogErrors.ListedTwice($"facts[{twice}]");

        if (await db.Categories.AnyAsync(c => c.Name == name && c.Id != currentId, ct))
            return CatalogErrors.CategoryExists;

        // Only a new image needs checking; the current one is already in use
        if (imageKey != currentImageKey && !(ImageKeys.IsValid(imageKey) && await images.ExistsAsync(imageKey, ct)))
            return CatalogErrors.ImageNotUploaded;

        return null;
    }
}
