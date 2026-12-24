using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Orders.Services;

// The Stripe side of an order that's already saved. Whatever saves an order that needs Stripe sets
// StripePending with it, so work cut short anywhere is found again, and every step is safe to repeat.
public sealed class OrderPayments(AppDbContext db, IPayments payments, ILogger<OrderPayments> logger)
{
    public async Task FinishAllAsync(CancellationToken ct)
    {
        var pending = await db.Orders.Where(o => o.StripePending).Select(o => o.OrderNumber).ToListAsync(ct);
        foreach (var orderNumber in pending)
            await FinishAsync(orderNumber, ct);
    }

    // Records the sale's tax, or gives the money back. A failure is logged, not thrown: the order stands
    // and PaymentRecoveryWorker tries again.
    public async Task FinishAsync(string orderNumber, CancellationToken ct)
    {
        try
        {
            var order = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == orderNumber, ct);
            if (!order.StripePending)
                return;

            if (order.Status is OrderStatus.Cancelled or OrderStatus.Refunded)
            {
                await payments.RefundAsync(order.StripePaymentIntentId, ct);
                // Saved before the tax, so a reversal that fails isn't told as a failed refund
                await RefreshReturnedAsync(order.StripePaymentIntentId, ct);
                if (order.StripeTaxTransactionId is { } recorded)
                    await payments.ReverseTaxAsync(recorded, orderNumber, ct);
            }
            else if (order.StripeTaxTransactionId is null)
            {
                order.StripeTaxTransactionId = await payments.RecordTaxAsync(order.StripeTaxCalculationId, orderNumber, ct);
                // Pending again, in case the order was cancelled meanwhile and refunded without this tax
                await db.Orders
                    .Where(o => o.Id == order.Id)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(o => o.StripeTaxTransactionId, order.StripeTaxTransactionId)
                        .SetProperty(o => o.StripePending, true), ct);
            }

            // Done only if the order is still what was handled here; a change since then has work of its own
            await db.Orders
                .Where(o => o.Id == order.Id && o.Status == order.Status && o.StripeTaxTransactionId == order.StripeTaxTransactionId)
                .ExecuteUpdateAsync(s => s.SetProperty(o => o.StripePending, false), ct);
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            logger.LogError(error, "The Stripe work for order {OrderNumber} isn't finished; trying again later", orderNumber);
        }
    }

    // Copies what was refunded and disputed, here or in Stripe's dashboard, onto the order. Asks Stripe
    // for the current amounts, so events that come late or out of order do no harm.
    public async Task RefreshReturnedAsync(string paymentIntentId, CancellationToken ct)
    {
        var orders = db.Orders.Where(o => o.StripePaymentIntentId == paymentIntentId);
        if (!await orders.AnyAsync(ct))
            return;

        var returned = await payments.GetReturnedAsync(paymentIntentId, ct);
        // An event that changes nothing leaves the order's version alone, so an admin's open page still saves
        await orders
            .Where(o => o.RefundedCents != returned.RefundedCents || o.DisputedCents != returned.DisputedCents)
            .ExecuteUpdateAsync(s => s
                .SetProperty(o => o.RefundedCents, returned.RefundedCents)
                .SetProperty(o => o.DisputedCents, returned.DisputedCents), ct);
    }
}
