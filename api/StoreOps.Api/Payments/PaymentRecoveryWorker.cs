using Microsoft.Extensions.Options;
using StoreOps.Api.Checkouts.Services;
using StoreOps.Api.Orders.Services;

namespace StoreOps.Api.Payments;

// Finishes what a crash, a lost webhook or Stripe being down left open: refunds and tax records that
// never went out, and paid checkouts with no order
public sealed class PaymentRecoveryWorker(
    IServiceScopeFactory scopes, IOptions<StripeOptions> stripe, ILogger<PaymentRecoveryWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!stripe.Value.IsConfigured)
            return;

        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await RecoverAsync(stoppingToken);
            }
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(error, "Checking for unfinished payments failed; trying again shortly");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task RecoverAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<OrderPayments>().FinishAllAsync(ct);
        await scope.ServiceProvider.GetRequiredService<OrderPlacement>().PlaceMissedAsync(ct);
    }
}
