using System.ComponentModel.DataAnnotations;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Orders.Models;

// A column and its direction: placed_desc is newest first
public enum AdminOrderSort
{
    Placed,
    PlacedDesc,
    Total,
    TotalDesc,
}

public sealed record AdminOrderQuery(
    string? Search, OrderStatus? Status, int? CustomerId, AdminOrderSort Sort, int Page, int PageSize);

// How many orders have a status
public sealed record StatusCount(OrderStatus Status, int Count);

public sealed record OrderPhotoResponse(string ImageUrl, bool IsCutOut);

// NextStatuses lets the list's bulk bar say which selected orders a change applies to (and what it
// refunds) before anything is sent: an order that's disputed isn't refunded. An order is named after its recipient:
// an account has only a username. Photos are of its first few lines, out of LineCount.
public sealed record AdminOrderSummaryResponse(
    string OrderNumber,
    OrderStatus Status,
    IReadOnlyList<OrderStatus> NextStatuses,
    DateTime PlacedAtUtc,
    string CustomerName,
    int ItemCount,
    int LineCount,
    IReadOnlyList<OrderPhotoResponse> Photos,
    int TotalCents,
    int RefundedCents,
    int DisputedCents,
    byte[] RowVersion);

// ChangedBy is the admin's username, or null for the system (the webhook placing the order)
public sealed record AdminOrderStepResponse(OrderStatus Status, DateTime ChangedAtUtc, string? Note, string? ChangedBy);

// CustomerId and Username are null for a guest's order. RefundPending means Stripe
// hasn't made the refund yet; it's tried again until it does.
public sealed record AdminOrderResponse(
    string OrderNumber,
    OrderStatus Status,
    IReadOnlyList<OrderStatus> NextStatuses,
    DateTime PlacedAtUtc,
    int? CustomerId,
    string? Username,
    string CustomerEmail,
    IReadOnlyList<OrderLineResponse> Lines,
    int SubtotalCents,
    int ShippingCents,
    int TaxCents,
    int TotalCents,
    int RefundedCents,
    bool RefundPending,
    int DisputedCents,
    PostalAddress ShipTo,
    Carrier? Carrier,
    string? TrackingNumber,
    string? TrackingUrl,
    DateOnly? EstimatedDeliveryDate,
    IReadOnlyList<AdminOrderStepResponse> Timeline,
    string StripePaymentIntentId,
    byte[] RowVersion);

// The order page's side panel: the status (unchanged, or one of NextStatuses) and the shipping details
public sealed record UpdateOrderRequest
{
    public required OrderStatus Status { get; init; }

    public Carrier? Carrier { get; init; }

    [StringLength(50)]
    public string? TrackingNumber { get; init; }

    public DateOnly? EstimatedDeliveryDate { get; init; }

    // Shown to the customer on the order's timeline, e.g. why it was cancelled
    [StringLength(300)]
    public string? Note { get; init; }

    // Null follows the store's default in Store settings
    public bool? EmailCustomer { get; init; }

    // Cancelling or refunding gives the customer's money back through Stripe, so the admin must say
    // they mean it (the page asks in a dialog that shows the amount)
    public bool ConfirmRefund { get; init; }

    [Required, MinLength(8), MaxLength(8)]
    public byte[] RowVersion { get; init; } = [];
}

// An order as the list showed it, so one that has changed since is left alone
public sealed record OpenedOrder
{
    [Required, StringLength(20)]
    public string OrderNumber { get; init; } = "";

    [Required, MinLength(8), MaxLength(8)]
    public byte[] RowVersion { get; init; } = [];
}

// An orders table's bulk bar: mark shipped, mark delivered, cancel
public sealed record BulkOrderStatusRequest
{
    [Required, MinLength(1), MaxLength(100)]
    public OpenedOrder[] Orders { get; init; } = [];

    public required OrderStatus Status { get; init; }

    // Null follows the store's default in Store settings
    public bool? EmailCustomer { get; init; }

    // Required to cancel or refund: each order is refunded in full
    public bool ConfirmRefund { get; init; }
}
