using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Emails;
using StoreOps.Api.Orders.Services;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Checkouts.Services;

// Turns a paid checkout into an order and queues its emails. Stripe's webhook, the confirmation page and
// the recovery job may all report the same payment, even at the same moment; every step is safe to repeat,
// and the unique PaymentIntent id on orders means there is only ever one order per payment.
public sealed class OrderPlacement(
    AppDbContext db,
    IPayments payments,
    OrderPayments orderPayments,
    StoreEmails emails,
    TimeProvider clock,
    ILogger<OrderPlacement> logger)
{
    // Longer than the three days Stripe itself keeps retrying a webhook
    private static readonly TimeSpan MissedPaymentWindow = TimeSpan.FromDays(7);

    // No 0/O or 1/I, so a number read out over the phone can't be misheard
    public const string OrderNumberAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    private static readonly JsonSerializerOptions DetailsJson = new(JsonSerializerDefaults.Web);

    public async Task PlaceAsync(string paymentIntentId, int amountReceivedCents, CancellationToken ct)
    {
        var orderNumber = await FindAsync(paymentIntentId, ct);
        if (orderNumber is null)
        {
            var checkout = await db.Checkouts
                .AsNoTracking()
                .Include(c => c.Lines)
                .SingleOrDefaultAsync(c => c.StripePaymentIntentId == paymentIntentId, ct);
            if (checkout is null)
            {
                // Not one of ours (another app on the same Stripe account, or a checkout from a reset database)
                logger.LogWarning("Payment {PaymentIntentId} matches no checkout; ignored", paymentIntentId);
                return;
            }

            orderNumber = await CreateAsync(checkout, amountReceivedCents, ct);
        }

        await orderPayments.FinishAsync(orderNumber, ct);
    }

    // Payments that went through while neither the webhook nor the confirmation page reported them
    public async Task PlaceMissedAsync(CancellationToken ct)
    {
        var since = clock.GetUtcNow().UtcDateTime - MissedPaymentWindow;
        await foreach (var paid in payments.PaidSinceAsync(since, ct))
        {
            if (!await db.Checkouts.AnyAsync(c => c.StripePaymentIntentId == paid.Id && c.Status == CheckoutStatus.Open, ct))
                continue;

            try
            {
                await PlaceMissedAsync(paid, ct);
            }
            catch (Exception error) when (!ct.IsCancellationRequested)
            {
                logger.LogError(error, "Placing the order for payment {PaymentIntentId} failed; trying again later", paid.Id);
            }
        }
    }

    // False when the money was already given back in Stripe, so there's no order to place
    public async Task<bool> PlaceMissedAsync(PaymentIntentState paid, CancellationToken ct)
    {
        var returned = await payments.GetReturnedAsync(paid.Id, ct);
        if (returned.RefundedCents >= paid.AmountReceivedCents)
            return false;

        await PlaceAsync(paid.Id, paid.AmountReceivedCents, ct);
        return true;
    }

    private async Task<string> CreateAsync(Checkout checkout, int amountReceivedCents, CancellationToken ct)
    {
        try
        {
            return await db.InTransactionAsync(() => CreateInTransactionAsync(checkout, amountReceivedCents, ct), ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            // The same payment, reported twice, was placed a moment ago; this attempt was rolled back.
            // Anything else (an order number or link clash) fails here, and the next attempt draws again.
            if (await FindAsync(checkout.StripePaymentIntentId, ct) is { } placedMeanwhile)
                return placedMeanwhile;
            throw;
        }
    }

    private async Task<string> CreateInTransactionAsync(Checkout checkout, int amountReceivedCents, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;

        // The money received must match the quote exactly, and every line must still be in stock;
        // otherwise the order is recorded as refunded
        var refundNote = amountReceivedCents != checkout.TotalCents
            ? "Your bag changed while you were paying, so this payment is being refunded in full. Please check out again."
            : !await TakeStockAsync(checkout.Lines, ct)
                ? "An item sold out while you were paying, so this payment is being refunded in full."
                : null;

        var order = new Order
        {
            OrderNumber = RandomNumberGenerator.GetString(OrderNumberAlphabet, 8),
            UserId = checkout.UserId,
            Email = checkout.Email,
            // A guest finds the order again through this private link, sent in its emails
            AccessToken = checkout.UserId is null ? RandomNumberGenerator.GetHexString(48, lowercase: true) : null,
            Status = refundNote is null ? OrderStatus.Pending : OrderStatus.Refunded,
            ShipTo = checkout.ShipTo,
            SubtotalCents = checkout.SubtotalCents,
            ShippingCents = checkout.ShippingCents,
            TaxCents = checkout.TaxCents,
            TotalCents = checkout.TotalCents,
            StripePaymentIntentId = checkout.StripePaymentIntentId,
            StripeTaxCalculationId = checkout.StripeTaxCalculationId,
            StripePending = true,
            PlacedAtUtc = now,
            Lines = checkout.Lines.Select(l => new OrderLine
            {
                VariantId = l.VariantId,
                ProductName = l.ProductName,
                VariantName = l.VariantName,
                UnitPriceCents = l.UnitPriceCents,
                ImageKey = l.ImageKey,
                Quantity = l.Quantity,
            }).ToList(),
            // The system placed it, so no one is named as the changer
            StatusHistory = [new OrderStatusChange { Status = OrderStatus.Pending, ChangedAtUtc = now }],
        };
        if (refundNote is not null)
            order.StatusHistory.Add(new OrderStatusChange { Status = OrderStatus.Refunded, ChangedAtUtc = now, Note = refundNote });
        db.Orders.Add(order);

        await db.Checkouts
            .Where(c => c.Id == checkout.Id)
            .ExecuteUpdateAsync(s => s
                .SetProperty(c => c.Status, CheckoutStatus.Completed)
                .SetProperty(c => c.CompletedAtUtc, now), ct);

        // What was bought leaves a customer's cart (a guest's is in their browser). After a refund the cart
        // stays, so the customer can try again.
        if (refundNote is null && checkout.UserId is { } userId)
        {
            var bought = checkout.Lines.Select(l => l.VariantId).ToList();
            await db.CartItems
                .Where(i => i.UserId == userId && bought.Contains(i.VariantId))
                .ExecuteDeleteAsync(ct);
        }

        await db.SaveChangesAsync(ct);

        db.ActivityLog.Add(new ActivityLogEntry
        {
            Action = ActivityAction.OrderCreated,
            EntityType = ActivityEntity.Order,
            EntityId = order.Id,
            OccurredAtUtc = now,
            DetailsJson = JsonSerializer.Serialize(
                new { order.OrderNumber, order.TotalCents, refunded = refundNote is not null }, DetailsJson),
        });

        // Queued in this transaction: sent only if the order is really saved
        await emails.AddForPlacedOrderAsync(order, ct);

        await db.SaveChangesAsync(ct);

        return order.OrderNumber;
    }

    // Takes each line's stock with one UPDATE that only succeeds while enough is left, so stock can
    // never go below zero. If a line can't be filled, the lines already taken are put back.
    private async Task<bool> TakeStockAsync(IEnumerable<CheckoutLine> lines, CancellationToken ct)
    {
        var taken = new List<CheckoutLine>();
        foreach (var line in lines)
        {
            var updated = await db.ProductVariants
                .Where(v => v.Id == line.VariantId && v.Stock >= line.Quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(v => v.Stock, v => v.Stock - line.Quantity), ct);
            if (updated == 1)
            {
                taken.Add(line);
                continue;
            }

            foreach (var put in taken)
                await db.ProductVariants
                    .Where(v => v.Id == put.VariantId)
                    .ExecuteUpdateAsync(s => s.SetProperty(v => v.Stock, v => v.Stock + put.Quantity), ct);
            return false;
        }

        return true;
    }

    private Task<string?> FindAsync(string paymentIntentId, CancellationToken ct) =>
        db.Orders
            .Where(o => o.StripePaymentIntentId == paymentIntentId)
            .Select(o => o.OrderNumber)
            .SingleOrDefaultAsync(ct);
}
