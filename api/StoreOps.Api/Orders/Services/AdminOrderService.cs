using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Emails;
using StoreOps.Api.Images;
using StoreOps.Api.Orders.Models;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Orders.Services;

public static class AdminOrderErrors
{
    public static ApiError NotAllowed(OrderStatus from, OrderStatus to) => new(StatusCodes.Status400BadRequest, "STATUS_NOT_ALLOWED",
        $"An order that is {from.ToString().ToLowerInvariant()} can't become {to.ToString().ToLowerInvariant()}.", Field: "status");

    public static readonly ApiError EditConflict = new(StatusCodes.Status409Conflict, "EDIT_CONFLICT",
        "This order changed after you opened it. Reload to see the latest version, then make your change again.");

    public static ApiError RefundNotConfirmed(int refundCents) => new(StatusCodes.Status400BadRequest, "REFUND_NOT_CONFIRMED",
        $"This refunds {Money.Format(refundCents)} to the customer's card. Confirm the refund to continue.", Field: "confirmRefund");

    public static readonly ApiError PaymentUnknown = new(StatusCodes.Status409Conflict, "PAYMENT_UNKNOWN",
        "Stripe has no payment for this order, so it can't be cancelled or refunded.");

    // Said of an open dispute and of a lost one
    public static readonly ApiError PaymentDisputed = new(StatusCodes.Status409Conflict, "PAYMENT_DISPUTED",
        "The customer's bank is handling this payment, so it can't be refunded here. Open it in Stripe.");
}

// Orders as the admin sees and moves them on. Every order was paid, so cancelling or refunding one
// gives the money back through Stripe, in full.
public sealed class AdminOrderService(
    AppDbContext db,
    StoreEmails emails,
    IPayments payments,
    OrderPayments orderPayments,
    IOptions<StripeOptions> stripe,
    TimeProvider clock)
{
    // How many of an order's lines the list shows a picture of
    private const int PhotoCount = 3;

    // Newest first
    public async Task<Paged<AdminOrderSummaryResponse>> ListAsync(AdminOrderQuery query, CancellationToken ct)
    {
        var orders = Found(query.Search, query.CustomerId);
        if (query.Status is { } status)
            orders = orders.Where(o => o.Status == status);

        var totalCount = await orders.CountAsync(ct);
        // The id breaks ties, so an order never shows up on two pages
        var sorted = query.Sort switch
        {
            AdminOrderSort.Placed => orders.OrderBy(o => o.PlacedAtUtc).ThenBy(o => o.Id),
            AdminOrderSort.Total => orders.OrderBy(o => o.TotalCents).ThenByDescending(o => o.Id),
            AdminOrderSort.TotalDesc => orders.OrderByDescending(o => o.TotalCents).ThenByDescending(o => o.Id),
            _ => orders.OrderByDescending(o => o.PlacedAtUtc).ThenByDescending(o => o.Id),
        };
        var items = await sorted
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(o => new
            {
                o.OrderNumber,
                o.Status,
                o.PlacedAtUtc,
                o.ShipTo.RecipientName,
                ItemCount = o.Lines.Sum(l => l.Quantity),
                LineCount = o.Lines.Count,
                Photos = o.Lines.OrderBy(l => l.VariantId).Take(PhotoCount).Select(l => new
                {
                    l.ImageKey,
                    IsCutOut = l.Variant.Product.Photos.Any(f => f.ImageKey == l.ImageKey && f.IsCutOut),
                }).ToList(),
                o.TotalCents,
                o.RefundedCents,
                o.DisputedCents,
                o.RowVersion,
            })
            .ToListAsync(ct);

        return new Paged<AdminOrderSummaryResponse>(
            items.Select(o => new AdminOrderSummaryResponse(
                o.OrderNumber, o.Status, Order.NextStatuses(o.Status), o.PlacedAtUtc, o.RecipientName, o.ItemCount, o.LineCount,
                o.Photos.Select(p => new OrderPhotoResponse(ImageKeys.UrlFor(p.ImageKey), p.IsCutOut)).ToList(),
                o.TotalCents, o.RefundedCents, o.DisputedCents, o.RowVersion)).ToList(),
            query.Page, query.PageSize, totalCount);
    }

    // How many orders each status has, for the same search and customer. A status without any is left out.
    public async Task<IReadOnlyList<StatusCount>> CountAsync(string? search, int? customerId, CancellationToken ct) =>
        await Found(search, customerId)
            .GroupBy(o => o.Status)
            .Select(g => new StatusCount(g.Key, g.Count()))
            .ToListAsync(ct);

    // Search matches the order number, its email, the customer's username, or the recipient
    private IQueryable<Order> Found(string? search, int? customerId)
    {
        var orders = db.Orders.AsQueryable();
        if (customerId is { } id)
            orders = orders.Where(o => o.UserId == id);
        if (search?.Trim() is { Length: > 0 } text)
            orders = orders.Where(o => o.OrderNumber == text.ToUpper()
                || o.Email.Contains(text)
                || (o.User != null && o.User.UserName!.Contains(text))
                || o.ShipTo.RecipientName.Contains(text));
        return orders;
    }

    public async Task<AdminOrderResponse?> GetAsync(string orderNumber, CancellationToken ct)
    {
        var order = await db.Orders
            .AsNoTracking()
            .Include(o => o.User)
            .Include(o => o.Lines).ThenInclude(l => l.Variant.Product.Photos)
            .Include(o => o.StatusHistory).ThenInclude(s => s.ChangedBy)
            .AsSplitQuery()
            .SingleOrDefaultAsync(o => o.OrderNumber == orderNumber, ct);

        return order is null ? null : ToResponse(order);
    }

    // Records the shipping details and, if it changed, the new status. An order cancelled or refunded before
    // it shipped gets its stock back, and its refund is asked for once the change is saved. The customer is
    // emailed if the admin chose to (or, when they didn't say, if the store's default says so).
    public async Task<(AdminOrderResponse? Order, ApiError? Error)> UpdateAsync(
        string orderNumber, UpdateOrderRequest request, int adminId, CancellationToken ct)
    {
        if (request.Status is OrderStatus.Cancelled or OrderStatus.Refunded && await PaymentIsUnknownAsync(orderNumber, request.Status, ct))
            return (null, AdminOrderErrors.PaymentUnknown);

        try
        {
            // One transaction: the order, its timeline, returned stock, the activity entry and the email
            if (await db.InTransactionAsync(() => ApplyAsync(orderNumber, request, adminId, ct), ct) is { } error)
                return (null, error);
        }
        catch (DbUpdateConcurrencyException)
        {
            return (null, AdminOrderErrors.EditConflict);
        }

        // Closing the page doesn't cut the refund short
        await orderPayments.FinishAsync(orderNumber, CancellationToken.None);
        return (await GetAsync(orderNumber, ct), null);
    }

    // A payment Stripe has never had (the demo orders') could never be refunded. Stripe being down is no
    // reason to refuse: the refund goes out once it's back.
    private async Task<bool> PaymentIsUnknownAsync(string orderNumber, OrderStatus newStatus, CancellationToken ct)
    {
        var paymentIntentId = await db.Orders
            .Where(o => o.OrderNumber == orderNumber && o.Status != newStatus)
            .Select(o => o.StripePaymentIntentId)
            .SingleOrDefaultAsync(ct);
        if (paymentIntentId is null || !stripe.Value.IsConfigured)
            return false;

        try
        {
            return await payments.GetPaymentIntentAsync(paymentIntentId, ct) is null;
        }
        catch (Exception error) when (error.IsPaymentFailure(ct))
        {
            return false;
        }
    }

    // The same status change for many orders, each checked and saved on its own with its shipping
    // details as they are. An order already in that status counts as done.
    public async Task<BulkResult<string>> BulkChangeStatusAsync(BulkOrderStatusRequest request, int adminId, CancellationToken ct) =>
        await Bulk.RunAsync(db, request.Orders.Select(o => o.OrderNumber), async orderNumber =>
        {
            if (await GetAsync(orderNumber, ct) is not { } current)
                return ApiError.NotFound;
            if (current.Status == request.Status)
                return null;

            var (_, error) = await UpdateAsync(orderNumber, new UpdateOrderRequest
            {
                Status = request.Status,
                Carrier = current.Carrier,
                TrackingNumber = current.TrackingNumber,
                EstimatedDeliveryDate = current.EstimatedDeliveryDate,
                EmailCustomer = request.EmailCustomer,
                ConfirmRefund = request.ConfirmRefund,
                RowVersion = request.Orders.First(o => o.OrderNumber == orderNumber).RowVersion,
            }, adminId, ct);
            return error;
        });

    private async Task<ApiError?> ApplyAsync(
        string orderNumber, UpdateOrderRequest request, int adminId, CancellationToken ct)
    {
        var order = await db.Orders
            .Include(o => o.User)
            .Include(o => o.Lines)
            .Include(o => o.StatusHistory)
            .AsSplitQuery()
            .SingleOrDefaultAsync(o => o.OrderNumber == orderNumber, ct);
        if (order is null)
            return ApiError.NotFound;

        // An update based on an older copy is refused: checked here, before the status rules, so the
        // admin hears what really happened, and again by the save in case the order changes in between
        if (!order.RowVersion.AsSpan().SequenceEqual(request.RowVersion))
            return AdminOrderErrors.EditConflict;
        db.Entry(order).Property(o => o.RowVersion).OriginalValue = request.RowVersion;

        var from = order.Status;
        var statusChanges = request.Status != from;
        if (statusChanges && !order.CanChangeTo(request.Status))
            return AdminOrderErrors.NotAllowed(from, request.Status);

        var refunds = statusChanges && request.Status is OrderStatus.Cancelled or OrderStatus.Refunded;
        if (refunds && order is { DisputedCents: > 0, UnrefundedCents: > 0 })
            return AdminOrderErrors.PaymentDisputed;
        if (refunds && !request.ConfirmRefund)
            return AdminOrderErrors.RefundNotConfirmed(order.UnrefundedCents);
        if (refunds && !stripe.Value.IsConfigured)
            return PaymentErrors.NotConfigured;

        order.Carrier = request.Carrier;
        order.TrackingNumber = string.IsNullOrWhiteSpace(request.TrackingNumber) ? null : request.TrackingNumber.Trim();
        order.EstimatedDeliveryDate = request.EstimatedDeliveryDate;

        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (statusChanges)
        {
            var now = clock.GetUtcNow().UtcDateTime;
            order.ChangeStatus(request.Status, now, adminId, note);
            order.StripePending |= refunds;

            db.ActivityLog.Add(Activity.Entry(ActivityAction.OrderStatusChanged, ActivityEntity.Order, order.Id, adminId,
                new { order.OrderNumber, from, to = request.Status, refundedCents = refunds ? order.UnrefundedCents : (int?)null }, clock));

            var emailCustomer = request.EmailCustomer
                ?? await db.StoreSettings.Select(s => s.EmailCustomerOnStatusUpdateByDefault).SingleAsync(ct);
            if (emailCustomer)
                await emails.AddStatusUpdateAsync(order, note, ct);
        }

        // The order is saved first, so an edit from an older copy fails before any stock moves
        await db.SaveChangesAsync(ct);

        // It never left the shop, so its stock can be sold again. Added in the database, like the
        // webhook takes it, so a sale of the same variant at the same moment isn't lost.
        if (refunds && from == OrderStatus.Pending)
        {
            foreach (var line in order.Lines)
                await db.ProductVariants
                    .Where(v => v.Id == line.VariantId)
                    .ExecuteUpdateAsync(s => s.SetProperty(v => v.Stock, v => v.Stock + line.Quantity), ct);
        }

        return null;
    }

    private static AdminOrderResponse ToResponse(Order order) => new(
        order.OrderNumber,
        order.Status,
        Order.NextStatuses(order.Status),
        order.PlacedAtUtc,
        order.UserId,
        order.User?.UserName,
        order.Email,
        order.Lines
            .OrderBy(l => l.VariantId)
            .Select(OrderLineResponse.From)
            .ToList(),
        order.SubtotalCents,
        order.ShippingCents,
        order.TaxCents,
        order.TotalCents,
        order.RefundedCents,
        order.StripePending && order.Status is OrderStatus.Cancelled or OrderStatus.Refunded && order.UnrefundedCents > 0,
        order.DisputedCents,
        order.ShipTo,
        order.Carrier,
        order.TrackingNumber,
        Tracking.UrlFor(order.Carrier, order.TrackingNumber),
        order.EstimatedDeliveryDate,
        order.StatusHistory
            .OrderBy(s => s.ChangedAtUtc).ThenBy(s => s.Id)
            .Select(s => new AdminOrderStepResponse(s.Status, s.ChangedAtUtc, s.Note, s.ChangedBy?.UserName))
            .ToList(),
        order.StripePaymentIntentId,
        order.RowVersion);
}
