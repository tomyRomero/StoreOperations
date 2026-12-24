using System.ComponentModel.DataAnnotations;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Orders.Models;

// Light and IsCutOut, here and on a line, are the photo's, or null and false once the product no longer has that photo
public sealed record OrderSummaryResponse(
    string OrderNumber,
    OrderStatus Status,
    DateTime PlacedAtUtc,
    int ItemCount,
    int TotalCents,
    string? ImageUrl,
    string? Light,
    bool IsCutOut);

public sealed record OrderLineResponse(
    int VariantId, int ProductId, string Name, string VariantName, int UnitPriceCents, int Quantity, int LineTotalCents,
    string ImageUrl, string? Light, bool IsCutOut)
{
    // The line comes with its variant's product and photos
    public static OrderLineResponse From(OrderLine line)
    {
        var photo = line.Variant.PhotoOf(line.ImageKey);
        return new(
            line.VariantId, line.Variant.ProductId, line.ProductName, line.VariantName, line.UnitPriceCents, line.Quantity, line.LineTotalCents,
            ImageKeys.UrlFor(line.ImageKey), photo?.Light, photo?.IsCutOut ?? false);
    }
}

// One step on the tracking timeline. The note explains a cancellation or refund.
public sealed record OrderStepResponse(OrderStatus Status, DateTime ChangedAtUtc, string? Note);

// Lines, prices and the address are as they were when the order was placed. RefundedCents is what has gone
// back to the buyer since, which can be a part.
public sealed record OrderResponse(
    string OrderNumber,
    OrderStatus Status,
    DateTime PlacedAtUtc,
    IReadOnlyList<OrderLineResponse> Lines,
    int SubtotalCents,
    int ShippingCents,
    int TaxCents,
    int TotalCents,
    int RefundedCents,
    PostalAddress ShipTo,
    Carrier? Carrier,
    string? TrackingNumber,
    string? TrackingUrl,
    DateOnly? EstimatedDeliveryDate,
    IReadOnlyList<OrderStepResponse> Timeline);

// A guest's order behind its private link. InAccount once it's been saved to an account.
public sealed record GuestOrderResponse(string Email, bool InAccount, OrderResponse Order);

public sealed record SavedOrderResponse(string OrderNumber);

// "Find your order"
public sealed record FindOrderRequest
{
    [Required, EmailAddress, StringLength(256)]
    public string Email { get; init; } = "";

    [Required, StringLength(20)]
    public string OrderNumber { get; init; } = "";
}
