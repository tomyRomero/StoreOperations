using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Catalog.Services;

// What the store and the console read of a product in the same way
internal static class ProductDetails
{
    // What sorting by price goes by: the cheapest variant, as on the card and in the console's table
    public static readonly Expression<Func<Product, int>> LowestPrice =
        p => p.Variants.Where(v => v.ArchivedAtUtc == null).Min(v => v.PriceCents);

    // A whole product, with every list in the order the admin gave it. Variants that have left the product are left out.
    public static IQueryable<Product> WithDetails(this IQueryable<Product> products) => products
        .Include(p => p.Category)
        .Include(p => p.Options.OrderBy(o => o.Position)).ThenInclude(o => o.Values.OrderBy(v => v.Position))
        .Include(p => p.Variants.Where(v => v.ArchivedAtUtc == null).OrderBy(v => v.Position)).ThenInclude(v => v.Values)
        .Include(p => p.Photos.OrderBy(f => f.Position))
        .Include(p => p.Facts.OrderBy(f => f.Position))
        .AsSplitQuery();

    // The variant's value for each option, in the options' order
    public static List<string> ValuesOf(this Product product, ProductVariant variant) =>
        product.Options.Select(o => o.Values.Single(v => variant.Values.Any(x => x.ValueId == v.Id)).Name).ToList();
}
