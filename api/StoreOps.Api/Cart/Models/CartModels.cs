using System.ComponentModel.DataAnnotations;

namespace StoreOps.Api.Cart.Models;

// What goes into a cart is a variant: the store's product answers carry its id
public sealed record AddToCartRequest
{
    [Range(1, int.MaxValue)]
    public required int VariantId { get; init; }

    [Range(1, 99)]
    public int Quantity { get; init; } = 1;
}

public sealed record SetQuantityRequest
{
    [Range(1, 99)]
    public required int Quantity { get; init; }
}

public sealed record CartLineRequest
{
    [Range(1, int.MaxValue)]
    public required int VariantId { get; init; }

    [Range(1, 99)]
    public required int Quantity { get; init; }
}

// A guest's cart from the browser, to merge after sign-in or to price before it
public sealed record CartLinesRequest
{
    [Required, MaxLength(100)]
    public List<CartLineRequest> Items { get; init; } = [];
}

// Why a line can't be bought right now. Checkout stays closed while any line has one.
public enum CartLineIssue
{
    // Archived: no longer sold
    Unavailable,
    OutOfStock,
    // Fewer in stock than the quantity in the cart
    NotEnoughStock,
}

// VariantId is the line's own; ProductId is where its picture and name lead. VariantName is "Oat, M", or
// empty for a product without options. Light and IsCutOut are its picture's, as on the product's page.
public sealed record CartLineResponse(
    int VariantId,
    int ProductId,
    string Name,
    string VariantName,
    int PriceCents,
    int? CompareAtPriceCents,
    string ImageUrl,
    string? Light,
    bool IsCutOut,
    int Quantity,
    int Stock,
    int LineTotalCents,
    CartLineIssue? Issue);

// Prices are today's, from the database. ItemCount and SubtotalCents leave out what is sold out or no longer sold.
public sealed record CartResponse(IReadOnlyList<CartLineResponse> Lines, int ItemCount, int SubtotalCents, bool CanCheckout);
