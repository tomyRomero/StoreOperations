using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Cart.Models;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Cart.Services;

// A signed-in customer's cart. Every price comes from the database at the time it's read, so a
// cart never shows a stale price; checkout prices it again.
public sealed class CartService(AppDbContext db, TimeProvider clock)
{
    public const int MaxQuantity = 99;

    private sealed record VariantData(
        int Id, int ProductId, string Name, string VariantName, int PriceCents, int? CompareAtPriceCents, string ImageKey,
        string? Light, bool IsCutOut, int Stock, bool Archived);

    public async Task<CartResponse> GetAsync(int userId, CancellationToken ct)
    {
        var lines = await db.CartItems
            .Where(i => i.UserId == userId)
            .OrderBy(i => i.AddedAtUtc).ThenBy(i => i.VariantId)
            .Select(i => new { i.VariantId, i.Quantity })
            .ToListAsync(ct);

        return await PriceAsync(lines.Select(l => KeyValuePair.Create(l.VariantId, l.Quantity)).ToList(), ct);
    }

    // Adds to what's already in the cart
    public async Task<(CartResponse? Cart, ApiError? Error)> AddAsync(int userId, int variantId, int quantity, CancellationToken ct)
    {
        var current = await db.CartItems
            .Where(i => i.UserId == userId && i.VariantId == variantId)
            .Select(i => (int?)i.Quantity)
            .SingleOrDefaultAsync(ct);

        return await SetQuantityAsync(userId, variantId, (current ?? 0) + quantity, ct);
    }

    public async Task<(CartResponse? Cart, ApiError? Error)> SetQuantityAsync(
        int userId, int variantId, int quantity, CancellationToken ct)
    {
        if (quantity > MaxQuantity)
            return (null, CartErrors.TooMany);

        var stock = await InStore()
            .Where(v => v.Id == variantId)
            .Select(v => (int?)v.Stock)
            .SingleOrDefaultAsync(ct);
        if (stock is null)
            return (null, CartErrors.ProductNotInStore);
        if (quantity > stock)
            return (null, CartErrors.NotEnoughStock(stock.Value));

        var item = await db.CartItems.SingleOrDefaultAsync(i => i.UserId == userId && i.VariantId == variantId, ct);
        if (item is null)
            db.CartItems.Add(new CartItem { UserId = userId, VariantId = variantId, Quantity = quantity, AddedAtUtc = Now });
        else
            item.Quantity = quantity;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            // The same variant was added from another tab a moment ago; its line wins
            db.ChangeTracker.Clear();
        }

        return (await GetAsync(userId, ct), null);
    }

    public async Task<CartResponse> RemoveAsync(int userId, int variantId, CancellationToken ct)
    {
        await db.CartItems.Where(i => i.UserId == userId && i.VariantId == variantId).ExecuteDeleteAsync(ct);
        return await GetAsync(userId, ct);
    }

    // After sign-in: the browser's guest cart joins the saved one. For a variant in both, the larger
    // quantity wins, limited to what's in stock. Those no longer sold are skipped.
    public async Task<CartResponse> MergeAsync(int userId, IReadOnlyList<CartLineRequest> guestLines, CancellationToken ct)
    {
        var wanted = Wanted(guestLines);
        var ids = wanted.Keys.ToList();
        var stock = await InStore()
            .Where(v => ids.Contains(v.Id))
            .Select(v => new { v.Id, v.Stock })
            .ToDictionaryAsync(v => v.Id, v => v.Stock, ct);
        var saved = await db.CartItems
            .Where(i => i.UserId == userId && ids.Contains(i.VariantId))
            .ToDictionaryAsync(i => i.VariantId, ct);

        foreach (var (variantId, quantity) in wanted)
        {
            if (!stock.TryGetValue(variantId, out var inStock) || inStock == 0)
                continue;

            var merged = Math.Min(quantity, inStock);
            if (saved.TryGetValue(variantId, out var item))
                item.Quantity = Math.Max(item.Quantity, merged);
            else
                db.CartItems.Add(new CartItem { UserId = userId, VariantId = variantId, Quantity = merged, AddedAtUtc = Now });
        }

        await db.SaveChangesAsync(ct);
        return await GetAsync(userId, ct);
    }

    // Prices a guest's cart with the same rules as a saved one, without saving anything
    public async Task<CartResponse> PreviewAsync(IReadOnlyList<CartLineRequest> guestLines, CancellationToken ct) =>
        await PriceAsync(Wanted(guestLines).ToList(), ct);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private IQueryable<ProductVariant> InStore() =>
        db.ProductVariants.Where(v => v.ArchivedAtUtc == null && v.Product.ArchivedAtUtc == null);

    // One quantity per variant, in the order the browser listed them
    private static Dictionary<int, int> Wanted(IReadOnlyList<CartLineRequest> lines)
    {
        var wanted = new Dictionary<int, int>();
        foreach (var line in lines)
            wanted[line.VariantId] = Math.Max(wanted.GetValueOrDefault(line.VariantId), line.Quantity);
        return wanted;
    }

    // The cart for these variant ids and quantities, in their order. Ids the store never had are left out.
    private async Task<CartResponse> PriceAsync(IReadOnlyList<KeyValuePair<int, int>> lines, CancellationToken ct)
    {
        var ids = lines.Select(l => l.Key).ToList();
        var variants = await db.ProductVariants
            .Where(v => ids.Contains(v.Id))
            .Select(v => new VariantData(
                v.Id, v.ProductId, v.Product.Name, v.Name, v.PriceCents, v.CompareAtPriceCents,
                v.ImageKey ?? v.Product.Photos.OrderBy(f => f.Position).Select(f => f.ImageKey).FirstOrDefault()!,
                v.Product.Photos.Where(f => v.ImageKey == null || f.ImageKey == v.ImageKey).OrderBy(f => f.Position).Select(f => f.Light).FirstOrDefault(),
                v.Product.Photos.Where(f => v.ImageKey == null || f.ImageKey == v.ImageKey).OrderBy(f => f.Position).Select(f => f.IsCutOut).FirstOrDefault(),
                v.Stock, v.ArchivedAtUtc != null || v.Product.ArchivedAtUtc != null))
            .ToDictionaryAsync(v => v.Id, ct);

        var responses = lines
            .Where(l => variants.ContainsKey(l.Key))
            .Select(l => (Variant: variants[l.Key], Quantity: l.Value))
            .Select(l => new CartLineResponse(
                l.Variant.Id,
                l.Variant.ProductId,
                l.Variant.Name,
                l.Variant.VariantName,
                l.Variant.PriceCents,
                l.Variant.CompareAtPriceCents,
                ImageKeys.UrlFor(l.Variant.ImageKey),
                l.Variant.Light,
                l.Variant.IsCutOut,
                l.Quantity,
                l.Variant.Stock,
                l.Variant.PriceCents * l.Quantity,
                IssueOf(l.Variant, l.Quantity)))
            .ToList();

        var buyable = responses.Where(l => l.Issue is not (CartLineIssue.Unavailable or CartLineIssue.OutOfStock)).ToList();
        return new CartResponse(
            responses,
            ItemCount: buyable.Sum(l => l.Quantity),
            SubtotalCents: buyable.Sum(l => l.LineTotalCents),
            CanCheckout: responses.Count > 0 && responses.All(l => l.Issue is null));
    }

    private static CartLineIssue? IssueOf(VariantData variant, int quantity) =>
        variant.Archived ? CartLineIssue.Unavailable
        : variant.Stock == 0 ? CartLineIssue.OutOfStock
        : quantity > variant.Stock ? CartLineIssue.NotEnoughStock
        : null;
}
