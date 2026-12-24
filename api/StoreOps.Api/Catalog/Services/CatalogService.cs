using System.Globalization;
using System.Linq.Expressions;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Catalog.Models;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Catalog.Services;

// What the storefront reads. Archived products never appear here.
public sealed class CatalogService(AppDbContext db)
{
    private static readonly Expression<Func<Product, ProductResponse>> ToResponse = p => new ProductResponse(
        p.Id, p.Name, p.Summary, p.Description,
        p.Variants.Where(v => v.ArchivedAtUtc == null).Min(v => v.PriceCents),
        p.Variants.Where(v => v.ArchivedAtUtc == null).Max(v => v.PriceCents),
        // Of two variants at the lowest price, the one on a deal
        p.Variants.Where(v => v.ArchivedAtUtc == null)
            .OrderBy(v => v.PriceCents).ThenByDescending(v => v.CompareAtPriceCents)
            .Select(v => v.CompareAtPriceCents).FirstOrDefault(),
        p.Variants.Any(v => v.ArchivedAtUtc == null && v.CompareAtPriceCents != null),
        p.DealDescription,
        p.Variants.Where(v => v.ArchivedAtUtc == null).Sum(v => v.Stock),
        p.CategoryId, p.Category.Name,
        ImageKeys.UrlFor(p.Photos.OrderBy(f => f.Position).Select(f => f.ImageKey).FirstOrDefault()!),
        p.Photos.OrderBy(f => f.Position).Select(f => f.Light).FirstOrDefault(),
        p.Photos.OrderBy(f => f.Position).Select(f => f.IsCutOut).FirstOrDefault(),
        p.Options.OrderBy(o => o.Position).Select(o => new ProductOptionResponse(
            o.Name,
            o.Values.OrderBy(v => v.Position).Select(v => new ProductOptionValueResponse(v.Name, v.Swatch)).ToList())).ToList(),
        p.Variants.Count(v => v.ArchivedAtUtc == null) == 1
            ? p.Variants.Where(v => v.ArchivedAtUtc == null).Select(v => (int?)v.Id).FirstOrDefault()
            : null);

    // The same answer from a product that's already loaded
    private static readonly Func<Product, ProductResponse> Card = ToResponse.Compile();

    public async Task<IReadOnlyList<CategoryResponse>> GetCategoriesAsync(CancellationToken ct) =>
        await db.Categories
            .OrderBy(c => c.Name)
            .Select(c => new CategoryResponse(
                c.Id, c.Name, c.Line, ImageKeys.UrlFor(c.ImageKey),
                c.Products.Count(p => p.ArchivedAtUtc == null),
                c.Products.Where(p => p.ArchivedAtUtc == null)
                    .SelectMany(p => p.Variants)
                    .Where(v => v.ArchivedAtUtc == null)
                    .Min(v => (int?)v.PriceCents)))
            .ToListAsync(ct);

    public async Task<Paged<ProductResponse>> GetProductsAsync(ProductQuery query, CancellationToken ct)
    {
        var products = InCategories(query.CategoryIds);

        if (query.Search?.Trim() is { Length: > 0 } search)
            products = products.Where(p => p.Name.Contains(search) || p.Category.Name.Contains(search));

        foreach (var fact in ByName(query.Facts))
        {
            var values = fact.ToList();
            products = products.Where(p => p.Facts.Any(f => f.Name == fact.Key && values.Contains(f.Value)));
        }

        // One and the same variant has to fit all of these: a medium in stock and a large on sale don't make
        // the product one that's on sale and in stock
        var variants = db.ProductVariants.Where(v => v.ArchivedAtUtc == null);

        if (query.OnDeal)
            variants = variants.Where(v => v.CompareAtPriceCents != null);

        if (query.InStock)
            variants = variants.Where(v => v.Stock > 0);

        if (query.MinPriceCents is { } min)
            variants = variants.Where(v => v.PriceCents >= min);

        if (query.MaxPriceCents is { } max)
            variants = variants.Where(v => v.PriceCents <= max);

        foreach (var option in ByName(query.Options))
        {
            var values = option.ToList();
            variants = variants.Where(v => v.Values.Any(x => values.Contains(x.Value.Name)
                && db.ProductOptions.Any(o => o.Id == x.OptionId && o.Name == option.Key)));
        }

        products = products.Where(p => variants.Any(v => v.ProductId == p.Id));

        var totalCount = await products.CountAsync(ct);
        var items = await Sorted(products, query.Sort)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(ToResponse)
            .ToListAsync(ct);

        return new Paged<ProductResponse>(items, query.Page, query.PageSize, totalCount);
    }

    // A name comes once in a product's options and once in its facts, so each row counted here is one product
    public async Task<ProductFiltersResponse> GetFiltersAsync(IReadOnlyList<int> categoryIds, CancellationToken ct)
    {
        var products = InCategories(categoryIds);

        // Values in the order the products themselves list them, so sizes don't come out by letter
        var options = await products
            .SelectMany(p => p.Options)
            .SelectMany(o => o.Values, (o, v) => new { Option = o.Name, v.Name, v.Swatch, v.Position })
            .GroupBy(v => new { v.Option, v.Name })
            .OrderBy(g => g.Key.Option).ThenBy(g => g.Average(v => v.Position)).ThenBy(g => g.Key.Name)
            .Select(g => new { g.Key.Option, Value = new OptionFilterValueResponse(g.Key.Name, g.Max(v => v.Swatch), g.Count()) })
            .ToListAsync(ct);

        var asked = await db.CategoryFacts
            .Where(f => categoryIds.Contains(f.CategoryId))
            .OrderBy(f => f.Position).ThenBy(f => f.CategoryId)
            .Select(f => f.Name)
            .ToListAsync(ct);
        var facts = (await products
            .SelectMany(p => p.Facts)
            .Where(f => asked.Contains(f.Name))
            .GroupBy(f => new { f.Name, f.Value })
            .Select(g => new { g.Key.Name, Value = new FactFilterValueResponse(g.Key.Value, g.Count()) })
            .ToListAsync(ct))
            .OrderBy(f => ByUnitAndNumber(f.Value.Name))
            .ToLookup(f => f.Name, f => f.Value, StringComparer.OrdinalIgnoreCase);

        return new ProductFiltersResponse(
            options.GroupBy(v => v.Option, v => v.Value, StringComparer.OrdinalIgnoreCase)
                .Select(o => new OptionFilterResponse(o.Key, o.ToList())).ToList(),
            // One that no product has filled in is nothing to filter by
            asked.Distinct(StringComparer.OrdinalIgnoreCase).Where(facts.Contains)
                .Select(name => new FactFilterResponse(name, facts[name].ToList())).ToList(),
            PriceSteps(await products.Select(ProductDetails.LowestPrice).ToListAsync(ct)));
    }

    // "4 in" before "14 in", and ounces apart from quarts. A value without a number in front goes by its letters.
    private static (string Unit, double Number) ByUnitAndNumber(string value)
    {
        var number = Regex.Match(value, @"^\d+(\.\d+)?").Value;
        return (value[number.Length..], number.Length == 0 ? 0 : double.Parse(number, CultureInfo.InvariantCulture));
    }

    // $1, $2, $5, $10 and so on, up to the highest price a product can have
    private static readonly int[] RoundPrices =
        [.. new[] { 100, 1_000, 10_000, 100_000, 1_000_000 }.SelectMany(p => new[] { p, 2 * p, 5 * p }), 10_000_000];

    // Up to three round prices that split the products as evenly as round prices can: the ones nearest to a quarter,
    // half and three quarters of them. One that has none or all of them under it, or as many as a lower one, splits
    // nothing.
    private static List<PriceFilterResponse> PriceSteps(List<int> prices)
    {
        var steps = RoundPrices
            .Select(max => new PriceFilterResponse(max, prices.Count(p => p <= max)))
            .Where(s => s.Count > 0 && s.Count < prices.Count)
            .DistinctBy(s => s.Count)
            .ToList();
        return steps.Count <= 3 ? steps : new[] { 1, 2, 3 }
            .Select(quarter => steps.MinBy(s => Math.Abs(4 * s.Count - quarter * prices.Count))!)
            .Distinct()
            .ToList();
    }

    public async Task<ProductDetailResponse?> GetProductAsync(int id, CancellationToken ct)
    {
        var product = await ActiveProducts().AsNoTracking().WithDetails().SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
            return null;

        var card = Card(product);
        return new ProductDetailResponse(
            card.Id, card.Name, card.Summary, card.Description, card.PriceCents, card.MaxPriceCents, card.CompareAtPriceCents,
            card.OnDeal, card.DealDescription, card.Stock, card.CategoryId, card.CategoryName, card.ImageUrl, card.Light, card.IsCutOut,
            card.Options, card.VariantId,
            product.Variants.Select(v => new ProductVariantResponse(
                v.Id, product.ValuesOf(v), v.PriceCents, v.CompareAtPriceCents, v.Stock,
                v.ImageKey is null ? null : ImageKeys.UrlFor(v.ImageKey))).ToList(),
            product.Photos.Select(f => new ProductPhotoResponse(ImageKeys.UrlFor(f.ImageKey), f.AltText, f.Light, f.IsCutOut)).ToList(),
            product.Facts.Select(f => new ProductFactResponse(f.Name, f.Value)).ToList());
    }

    // Other products from the same category, newest first. Null when the product isn't in the store.
    public async Task<IReadOnlyList<ProductResponse>?> GetRelatedAsync(int id, int limit, CancellationToken ct)
    {
        var categoryId = await ActiveProducts()
            .Where(p => p.Id == id)
            .Select(p => (int?)p.CategoryId)
            .SingleOrDefaultAsync(ct);
        if (categoryId is null)
            return null;

        return await Sorted(ActiveProducts().Where(p => p.CategoryId == categoryId && p.Id != id), ProductSort.Newest)
            .Take(limit)
            .Select(ToResponse)
            .ToListAsync(ct);
    }

    // Colors and a size, say: any of the colors will do, but the size has to fit too
    private static IEnumerable<IGrouping<string, string>> ByName(IEnumerable<string> filters) => filters
        .Select(f => f.Split(':', 2, StringSplitOptions.TrimEntries))
        .GroupBy(f => f[0], f => f[1], StringComparer.OrdinalIgnoreCase);

    private IQueryable<Product> InCategories(IReadOnlyList<int> categoryIds) =>
        categoryIds.Count > 0 ? ActiveProducts().Where(p => categoryIds.Contains(p.CategoryId)) : ActiveProducts();

    // In one query: a card's options and their values are a handful of rows
    private IQueryable<Product> ActiveProducts() => db.Products.AsSingleQuery().Where(p => p.ArchivedAtUtc == null);

    // The id breaks ties, so a product never shows up on two pages
    private static IQueryable<Product> Sorted(IQueryable<Product> products, ProductSort sort) => sort switch
    {
        ProductSort.Oldest => products.OrderBy(p => p.CreatedAtUtc).ThenBy(p => p.Id),
        ProductSort.Cheapest => products.OrderBy(ProductDetails.LowestPrice).ThenBy(p => p.Id),
        ProductSort.Priciest => products.OrderByDescending(ProductDetails.LowestPrice).ThenBy(p => p.Id),
        _ => products.OrderByDescending(p => p.CreatedAtUtc).ThenByDescending(p => p.Id),
    };
}
