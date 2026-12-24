using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using StoreOps.Api.Checkouts.Services;
using StoreOps.Api.Domain;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Data;

// Once a day, deletes what holds people's details and is no longer needed: emails sent, and checkouts
// finished or left unpaid, more than 30 days ago
public sealed class CleanupWorker(
    IServiceScopeFactory scopes,
    IPayments payments,
    IOptions<StripeOptions> stripe,
    TimeProvider clock,
    ILogger<CleanupWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromDays(1);
    private static readonly TimeSpan KeptFor = TimeSpan.FromDays(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await CleanUpAsync(stoppingToken);
            }
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(error, "Deleting old emails and checkouts failed; trying again tomorrow");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task CleanUpAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var now = clock.GetUtcNow().UtcDateTime;
        var cutoff = now - KeptFor;

        await db.EmailOutbox.Where(m => m.Status == EmailStatus.Sent && m.SentAtUtc < cutoff).ExecuteDeleteAsync(ct);
        await db.LoginAttemptCounts.Where(a => a.EndsAtUtc < now).ExecuteDeleteAsync(ct);
        await db.Checkouts.Where(c => c.Status == CheckoutStatus.Completed && c.CompletedAtUtc < cutoff).ExecuteDeleteAsync(ct);
        if (stripe.Value.IsConfigured)
            await DeleteUnpaidCheckoutsAsync(db, scope.ServiceProvider.GetRequiredService<OrderPlacement>(), cutoff, ct);
    }

    private async Task DeleteUnpaidCheckoutsAsync(AppDbContext db, OrderPlacement placement, DateTime cutoff, CancellationToken ct)
    {
        var untouched = db.Checkouts.Where(c => c.Status == CheckoutStatus.Open && c.UpdatedAtUtc < cutoff);
        foreach (var checkout in await untouched.Select(c => new { c.Id, c.StripePaymentIntentId }).ToListAsync(ct))
        {
            try
            {
                var intent = await payments.GetPaymentIntentAsync(checkout.StripePaymentIntentId, ct);
                if (intent is { Status: PaymentIntentState.Succeeded })
                {
                    // Paid after all: it becomes its order now
                    if (await placement.PlaceMissedAsync(intent, ct))
                        continue;
                }
                // Cancelled at Stripe first, so a page still open somewhere can't pay for a checkout that's gone
                else if (intent is { CanChangeAmount: true })
                    await payments.CancelPaymentIntentAsync(intent.Id, ct);
                // Still being paid
                else if (intent is not (null or { Status: PaymentIntentState.Canceled }))
                    continue;

                // Only if the shopper didn't come back meanwhile
                await untouched.Where(c => c.Id == checkout.Id).ExecuteDeleteAsync(ct);
            }
            catch (Exception error) when (!ct.IsCancellationRequested)
            {
                logger.LogError(error, "Deleting checkout {CheckoutId} failed; trying again tomorrow", checkout.Id);
            }
        }
    }
}
