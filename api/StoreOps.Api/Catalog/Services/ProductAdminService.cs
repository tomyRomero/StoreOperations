using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Catalog.Models;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Catalog.Services;

// Products are archived, never deleted, so past orders keep their links. Every change is written to
// the activity feed in the same save as the change itself.
public sealed class ProductAdminService(AppDbContext db, ImageStorage images, TimeProvider clock)
{
    // The days a product's sales are counted over in the list, as on the console's home page
    private const int SoldDays = 30;

    public async Task<Paged<AdminProductSummaryResponse>> ListAsync(AdminProductQuery query, CancellationToken ct)
    {
        var settings = await db.StoreSettings.AsNoTracking().SingleAsync(ct);
        var products = Filtered(query.Filter, settings.LowStockThreshold);
        products = query.Status switch
        {
            ProductStatus.Archived => products.Where(p => p.ArchivedAtUtc != null),
            ProductStatus.All => products,
            _ => products.Where(p => p.ArchivedAtUtc == null),
        };

        var sold = SoldLately(TimeZoneInfo.FindSystemTimeZoneById(settings.TimeZoneId));
        var totalCount = await products.CountAsync(ct);
        var items = await Sorted(products, query.Sort, sold)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(ToSummary(settings.LowStockThreshold, sold))
            .ToListAsync(ct);

        return new Paged<AdminProductSummaryResponse>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<ProductCountsResponse> CountAsync(AdminProductFilter filter, CancellationToken ct)
    {
        var limit = await db.StoreSettings.Select(s => s.LowStockThreshold).SingleAsync(ct);
        var products = Filtered(filter, limit);
        var active = products.Where(p => p.ArchivedAtUtc == null);
        return new ProductCountsResponse(
            await active.CountAsync(ct),
            await products.CountAsync(p => p.ArchivedAtUtc != null, ct),
            await WithStock(active, StockLevel.Low, limit).CountAsync(ct),
            await WithStock(active, StockLevel.SoldOut, limit).CountAsync(ct));
    }

    private IQueryable<Product> Filtered(AdminProductFilter filter, int lowStockThreshold)
    {
        var products = db.Products.AsQueryable();
        if (filter.Search?.Trim() is { Length: > 0 } search)
            products = products.Where(p => p.Name.Contains(search) || p.Category.Name.Contains(search));
        if (filter.CategoryId is { } categoryId)
            products = products.Where(p => p.CategoryId == categoryId);
        if (filter.OnDeal)
            products = products.Where(p => p.Variants.Any(v => v.ArchivedAtUtc == null && v.CompareAtPriceCents != null));
        return filter.Stock is { } level ? WithStock(products, level, lowStockThreshold) : products;
    }

    private static IQueryable<Product> WithStock(IQueryable<Product> products, StockLevel level, int limit) => level switch
    {
        StockLevel.InStock => products.Where(p => p.Variants.All(v => v.ArchivedAtUtc != null || v.Stock > limit)),
        StockLevel.SoldOut => products.Where(p => p.Variants.All(v => v.ArchivedAtUtc != null || v.Stock <= 0)),
        StockLevel.Low => WithStock(products, StockLevel.Restock, limit).Where(p => p.Variants.Any(v => v.ArchivedAtUtc == null && v.Stock > 0)),
        _ => products.Where(p => p.Variants.Any(v => v.ArchivedAtUtc == null && v.Stock <= limit)),
    };

    // Every line sold in the store's last days, today included
    private IQueryable<OrderLine> SoldLately(TimeZoneInfo zone)
    {
        var fromUtc = StoreDays.StartUtc(StoreDays.Of(clock.GetUtcNow().UtcDateTime, zone).AddDays(1 - SoldDays), zone);
        return db.Orders.ThatWentAhead().Where(o => o.PlacedAtUtc >= fromUtc).SelectMany(o => o.Lines);
    }

    private static Expression<Func<Product, AdminProductSummaryResponse>> ToSummary(int lowStockThreshold, IQueryable<OrderLine> sold) =>
        p => new AdminProductSummaryResponse(
            p.Id, p.Name, p.CategoryId, p.Category.Name,
            p.Variants.Where(v => v.ArchivedAtUtc == null).Min(v => v.PriceCents),
            p.Variants.Where(v => v.ArchivedAtUtc == null).Max(v => v.PriceCents),
            p.Variants.Where(v => v.ArchivedAtUtc == null)
                .OrderBy(v => v.PriceCents).ThenByDescending(v => v.CompareAtPriceCents)
                .Select(v => v.CompareAtPriceCents).FirstOrDefault(),
            p.Variants.Any(v => v.ArchivedAtUtc == null && v.CompareAtPriceCents != null),
            p.Variants.Where(v => v.ArchivedAtUtc == null).Sum(v => v.Stock),
            p.Variants.Count(v => v.ArchivedAtUtc == null),
            p.Variants.Count(v => v.ArchivedAtUtc == null && v.Stock <= lowStockThreshold),
            p.Variants.Count(v => v.ArchivedAtUtc == null && v.Stock <= 0),
            sold.Where(l => l.Variant.ProductId == p.Id).Sum(l => l.Quantity),
            ImageKeys.UrlFor(p.Photos.OrderBy(f => f.Position).Select(f => f.ImageKey).FirstOrDefault()!),
            p.Photos.OrderBy(f => f.Position).Select(f => f.IsCutOut).FirstOrDefault(),
            p.ArchivedAtUtc);

    public async Task<AdminProductResponse?> GetAsync(int id, CancellationToken ct)
    {
        if (await db.Products.AsNoTracking().WithDetails().SingleOrDefaultAsync(p => p.Id == id, ct) is not { } product)
            return null;

        var zone = TimeZoneInfo.FindSystemTimeZoneById(await db.StoreSettings.Select(s => s.TimeZoneId).SingleAsync(ct));
        return ToResponse(product, await SoldLately(zone).Where(l => l.Variant.ProductId == id).SumAsync(l => l.Quantity, ct));
    }

    public async Task<(AdminProductResponse? Product, ApiError? Error)> CreateAsync(
        ProductRequest request, int adminId, CancellationToken ct)
    {
        if ((await CheckAsync(request, id: null, ct) ?? await CheckPhotosAsync(request, id: null, ct)) is { } error)
            return (null, error);

        int id;
        try
        {
            id = await db.InTransactionAsync(async () =>
            {
                var product = new Product { Name = "", Description = "" };
                Fill(product, request);
                db.Products.Add(product);
                await db.SaveChangesAsync(ct);

                db.ActivityLog.Add(Activity.Entry(
                    ActivityAction.ProductCreated, ActivityEntity.Product, product.Id, adminId, new { name = product.Name }, clock));
                await db.SaveChangesAsync(ct);
                return product.Id;
            }, ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return (null, JustTaken(exception));
        }

        return (await GetAsync(id, ct), null);
    }

    public async Task<(AdminProductResponse? Product, ApiError? Error)> UpdateAsync(
        int id, UpdateProductRequest request, int adminId, CancellationToken ct)
    {
        // Asked before the transaction opens, so none of its locks waits for the image storage
        var photoError = await CheckPhotosAsync(request, id, ct);
        try
        {
            if (await db.InTransactionAsync(() => ApplyAsync(id, request, photoError, adminId, ct), ct) is { } error)
                return (null, error);
        }
        catch (DbUpdateConcurrencyException)
        {
            return (null, CatalogErrors.EditConflict);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return (null, JustTaken(exception));
        }

        return (await GetAsync(id, ct), null);
    }

    private async Task<ApiError?> ApplyAsync(
        int id, UpdateProductRequest request, ApiError? photoError, int adminId, CancellationToken ct)
    {
        var product = await db.Products.WithDetails().SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
            return ApiError.NotFound;
        if (product.ArchivedAtUtc is not null)
            return CatalogErrors.ProductArchived;
        // Checked before anything else, so the admin hears what really happened, and again by each save in
        // case an order takes stock in between
        if (ChangedSince(product, request))
            return CatalogErrors.EditConflict;
        if ((await CheckAsync(request, id, ct) ?? photoError) is { } error)
            return error;
        var wasOnDeal = IsOnDeal(product);

        // First everything steps aside: names, values and codes can trade places in one edit, and the unique
        // indexes would refuse the first of them to move
        foreach (var variant in product.Variants)
        {
            variant.ArchivedAtUtc = clock.GetUtcNow().UtcDateTime;
            // Marked as deleted before the options go: EF refuses to drop an option's value that a variant still has
            db.RemoveRange(variant.Values);
        }
        product.Options.Clear();
        product.Photos.Clear();
        product.Facts.Clear();
        await db.SaveChangesAsync(ct);

        // Then what the form lists comes in. A variant it no longer lists stays archived.
        Fill(product, request);
        Touch(product);
        db.ActivityLog.Add(EditEntry(product, wasOnDeal, adminId));
        await db.SaveChangesAsync(ct);
        return null;
    }

    private static bool IsOnDeal(Product product) =>
        product.Variants.Exists(v => v is { ArchivedAtUtc: null, CompareAtPriceCents: not null });

    // An edit that starts or ends a deal is told as that. The feed names one price: the lowest of the deal.
    private ActivityLogEntry EditEntry(Product product, bool wasOnDeal, int adminId)
    {
        if (wasOnDeal || !IsOnDeal(product))
        {
            return Activity.Entry(wasOnDeal && !IsOnDeal(product) ? ActivityAction.DealEnded : ActivityAction.ProductUpdated,
                ActivityEntity.Product, product.Id, adminId, new { name = product.Name }, clock);
        }

        var lowest = product.Variants.Where(v => v is { ArchivedAtUtc: null, CompareAtPriceCents: not null }).MinBy(v => v.PriceCents)!;
        return Activity.Entry(ActivityAction.DealStarted, ActivityEntity.Product, product.Id, adminId,
            new { name = product.Name, dealPriceCents = lowest.PriceCents, regularPriceCents = lowest.CompareAtPriceCents }, clock);
    }

    // Whether the product, or a variant the form sends back, isn't what it was when the edit started
    private static bool ChangedSince(Product product, UpdateProductRequest request)
    {
        if (!product.RowVersion.AsSpan().SequenceEqual(request.RowVersion))
            return true;

        var variants = product.Variants.ToDictionary(v => v.Id);
        return request.Variants.Exists(wanted => wanted.Id is { } id
            && !(variants.Remove(id, out var variant) && variant.RowVersion.AsSpan().SequenceEqual(wanted.RowVersion)));
    }

    // Writes the form onto the product. Variants are matched by their id, so one keeps its orders and its
    // place in people's bags whatever its values are called now.
    private static void Fill(Product product, ProductRequest request)
    {
        product.Name = request.Name.Trim();
        product.Summary = Blank(request.Summary);
        product.Description = request.Description.Trim();
        product.CategoryId = request.CategoryId;
        product.Options = request.Options.Select((option, i) => new ProductOption
        {
            Name = option.Name.Trim(),
            Position = i,
            Values = option.Values.Select((value, j) => new ProductOptionValue
            {
                Name = value.Name.Trim(),
                Swatch = Blank(value.Swatch)?.ToUpperInvariant(),
                Position = j,
            }).ToList(),
        }).ToList();
        product.Photos = request.Photos.Select((photo, i) => new ProductPhoto
        {
            ImageKey = photo.ImageKey,
            AltText = Blank(photo.AltText),
            Light = Blank(photo.Light)?.ToUpperInvariant(),
            IsCutOut = photo.IsCutOut,
            Position = i,
        }).ToList();
        product.Facts = request.Facts.Select((fact, i) => new ProductFact
        {
            Name = fact.Name.Trim(),
            Value = fact.Value.Trim(),
            Position = i,
        }).ToList();

        for (var i = 0; i < request.Variants.Count; i++)
        {
            var wanted = request.Variants[i];
            var variant = product.Variants.Find(v => v.Id == wanted.Id);
            if (variant is null)
                product.Variants.Add(variant = new ProductVariant());

            var values = product.Options
                .Select((option, j) => option.Values.Single(v => VariantRules.Same(v.Name, wanted.Values[j])))
                .ToList();
            variant.Name = string.Join(", ", values.Select(v => v.Name));
            variant.Values = values.Select(v => new ProductVariantValue { Value = v }).ToList();
            variant.Code = Blank(wanted.Code);
            variant.PriceCents = wanted.PriceCents;
            variant.CompareAtPriceCents = wanted.CompareAtPriceCents;
            variant.Stock = wanted.Stock;
            variant.ImageKey = Blank(wanted.ImageKey);
            variant.Position = i;
            variant.ArchivedAtUtc = null;
        }

        product.DealDescription = IsOnDeal(product) ? Blank(request.DealDescription) : null;
    }

    // Puts every regular price back. Ending a deal that isn't running changes nothing.
    public async Task<(AdminProductResponse? Product, ApiError? Error)> EndDealAsync(int id, int adminId, CancellationToken ct)
    {
        var product = await WithVariantsAsync(id, ct);
        if (product is null)
            return (null, ApiError.NotFound);
        if (!product.Variants.Exists(v => v.CompareAtPriceCents is not null))
            return (await GetAsync(id, ct), null);

        foreach (var variant in product.Variants)
        {
            variant.PriceCents = variant.CompareAtPriceCents ?? variant.PriceCents;
            variant.CompareAtPriceCents = null;
        }
        product.DealDescription = null;
        db.ActivityLog.Add(Activity.Entry(
            ActivityAction.DealEnded, ActivityEntity.Product, id, adminId, new { name = product.Name }, clock));

        return await SaveAsync(product, ct);
    }

    // Takes the product out of the store and frees its name. Archiving twice changes nothing.
    public async Task<(AdminProductResponse? Product, ApiError? Error)> ArchiveAsync(int id, int adminId, CancellationToken ct)
    {
        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
            return (null, ApiError.NotFound);
        if (product.ArchivedAtUtc is not null)
            return (await GetAsync(id, ct), null);

        product.ArchivedAtUtc = clock.GetUtcNow().UtcDateTime;
        db.ActivityLog.Add(Activity.Entry(
            ActivityAction.ProductArchived, ActivityEntity.Product, id, adminId, new { name = product.Name }, clock));

        return await SaveAsync(product, ct);
    }

    // Moves the product to another category. Moving it where it already is changes nothing.
    public async Task<(AdminProductResponse? Product, ApiError? Error)> MoveAsync(
        int id, int categoryId, int adminId, CancellationToken ct)
    {
        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
            return (null, ApiError.NotFound);
        if (product.ArchivedAtUtc is not null)
            return (null, CatalogErrors.ProductArchived);
        if (product.CategoryId == categoryId)
            return (await GetAsync(id, ct), null);
        if (!await db.Categories.AnyAsync(c => c.Id == categoryId, ct))
            return (null, CatalogErrors.UnknownCategory);

        product.CategoryId = categoryId;
        db.ActivityLog.Add(Activity.Entry(
            ActivityAction.ProductUpdated, ActivityEntity.Product, id, adminId, new { name = product.Name, categoryId }, clock));

        return await SaveAsync(product, ct);
    }

    // The same actions for many products at once, with a report of what each one did
    public async Task<(BulkResult<int>? Result, ApiError? Error)> BulkAsync(ProductBulkRequest request, int adminId, CancellationToken ct)
    {
        if (request.Action == ProductBulkAction.Move)
        {
            if (request.CategoryId is not { } categoryId || !await db.Categories.AnyAsync(c => c.Id == categoryId, ct))
                return (null, CatalogErrors.UnknownCategory);
        }

        var result = await Bulk.RunAsync(db, request.Ids, async id => (request.Action switch
        {
            ProductBulkAction.Archive => await ArchiveAsync(id, adminId, ct),
            ProductBulkAction.EndDeal => await EndDealAsync(id, adminId, ct),
            _ => await MoveAsync(id, request.CategoryId!.Value, adminId, ct),
        }).Error);
        return (result, null);
    }

    // Puts an archived product back in the store, unless another product has taken its name
    public async Task<(AdminProductResponse? Product, ApiError? Error)> RestoreAsync(int id, int adminId, CancellationToken ct)
    {
        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
            return (null, ApiError.NotFound);
        if (product.ArchivedAtUtc is null)
            return (await GetAsync(id, ct), null);

        if (await NameInUseAsync(product.Name, id, ct))
            return (null, CatalogErrors.ProductExists);

        product.ArchivedAtUtc = null;
        db.ActivityLog.Add(Activity.Entry(
            ActivityAction.ProductRestored, ActivityEntity.Product, id, adminId, new { name = product.Name }, clock));

        return await SaveAsync(product, ct);
    }

    private Task<Product?> WithVariantsAsync(int id, CancellationToken ct) =>
        db.Products.Include(p => p.Variants.Where(v => v.ArchivedAtUtc == null)).SingleOrDefaultAsync(p => p.Id == id, ct);

    // A change to its variants alone is a change to the product too: a new version, and a new time
    private void Touch(Product product) => product.UpdatedAtUtc = clock.GetUtcNow().UtcDateTime;

    private async Task<(AdminProductResponse? Product, ApiError? Error)> SaveAsync(Product product, CancellationToken ct)
    {
        Touch(product);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return (null, CatalogErrors.EditConflict);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return (null, JustTaken(exception));
        }

        return (await GetAsync(product.Id, ct), null);
    }

    // What another admin took between the check and the save
    private static ApiError JustTaken(DbUpdateException exception) =>
        exception.IsUniqueViolation("UX_ProductVariants_Code_Active") ? CatalogErrors.CodeJustTaken : CatalogErrors.ProductExists;

    // Friendly checks before saving. The unique indexes still decide a race between two admins.
    private async Task<ApiError?> CheckAsync(ProductRequest request, int? id, CancellationToken ct)
    {
        if (await NameInUseAsync(request.Name.Trim(), id, ct))
            return CatalogErrors.ProductExists;

        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, ct))
            return CatalogErrors.UnknownCategory;

        if (VariantRules.Check(request) is { } error)
            return error;

        return await CheckCodesAsync(request, id, ct);
    }

    // Codes are unique among all variants that haven't been archived, an archived product's included
    private async Task<ApiError?> CheckCodesAsync(ProductRequest request, int? exceptId, CancellationToken ct)
    {
        var codes = request.Variants.Select(v => Blank(v.Code)).ToList();
        if (VariantRules.RepeatIn(codes) is >= 0 and var repeat)
            return CatalogErrors.CodeInUse(codes[repeat]!, "Another variant", $"variants[{repeat}].code");

        var taken = await db.ProductVariants
            .Where(v => v.ArchivedAtUtc == null && v.ProductId != exceptId && v.Code != null && codes.Contains(v.Code))
            .Select(v => new { v.Code, v.Product.Name })
            .FirstOrDefaultAsync(ct);
        return taken is null
            ? null
            : CatalogErrors.CodeInUse(taken.Code!, taken.Name, $"variants[{codes.FindIndex(c => VariantRules.Same(c, taken.Code))}].code");
    }

    // Only new photos need checking; the ones the product has are already in use
    private async Task<ApiError?> CheckPhotosAsync(ProductRequest request, int? id, CancellationToken ct)
    {
        var known = await db.ProductPhotos.Where(f => f.ProductId == id).Select(f => f.ImageKey).ToHashSetAsync(ct);
        for (var i = 0; i < request.Photos.Count; i++)
        {
            var key = request.Photos[i].ImageKey;
            if (known.Add(key) && !(ImageKeys.IsValid(key) && await images.ExistsAsync(key, ct)))
                return CatalogErrors.ImageNotUploaded with { Field = $"photos[{i}].imageKey" };
        }

        return null;
    }

    private static string? Blank(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static AdminProductResponse ToResponse(Product product, int soldIn30Days) => new(
        product.Id, product.Name, product.Summary, product.Description, product.CategoryId, product.Category.Name, product.DealDescription,
        product.Options.Select(o => new ProductOptionResponse(
            o.Name, o.Values.Select(v => new ProductOptionValueResponse(v.Name, v.Swatch)).ToList())).ToList(),
        product.Variants.Select(v => new AdminVariantResponse(
            v.Id, product.ValuesOf(v), v.Code, v.PriceCents, v.CompareAtPriceCents, v.Stock,
            v.ImageKey, v.RowVersion)).ToList(),
        product.Photos.Select(f => new AdminPhotoResponse(f.ImageKey, ImageKeys.UrlFor(f.ImageKey), f.AltText, f.Light, f.IsCutOut)).ToList(),
        product.Facts.Select(f => new ProductFactResponse(f.Name, f.Value)).ToList(),
        soldIn30Days, product.ArchivedAtUtc, product.RowVersion);

    // The id breaks ties, so a product never shows up on two pages
    private static IQueryable<Product> Sorted(IQueryable<Product> products, AdminProductSort sort, IQueryable<OrderLine> sold) => sort switch
    {
        AdminProductSort.NameDesc => products.OrderByDescending(p => p.Name).ThenBy(p => p.Id),
        AdminProductSort.Price => products.OrderBy(ProductDetails.LowestPrice).ThenBy(p => p.Id),
        AdminProductSort.PriceDesc => products.OrderByDescending(ProductDetails.LowestPrice).ThenBy(p => p.Id),
        AdminProductSort.Stock => products
            .OrderBy(p => p.Variants.Where(v => v.ArchivedAtUtc == null).Sum(v => v.Stock)).ThenBy(p => p.Id),
        AdminProductSort.StockDesc => products
            .OrderByDescending(p => p.Variants.Where(v => v.ArchivedAtUtc == null).Sum(v => v.Stock)).ThenBy(p => p.Id),
        AdminProductSort.Sold => products
            .OrderBy(p => sold.Where(l => l.Variant.ProductId == p.Id).Sum(l => l.Quantity)).ThenBy(p => p.Id),
        AdminProductSort.SoldDesc => products
            .OrderByDescending(p => sold.Where(l => l.Variant.ProductId == p.Id).Sum(l => l.Quantity)).ThenBy(p => p.Id),
        _ => products.OrderBy(p => p.Name).ThenBy(p => p.Id),
    };

    // Names are unique among products in the store; archived products don't count
    private Task<bool> NameInUseAsync(string name, int? exceptId, CancellationToken ct) =>
        db.Products.AnyAsync(p => p.Name == name && p.ArchivedAtUtc == null && p.Id != exceptId, ct);
}
