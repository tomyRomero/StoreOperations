using Stripe;
using StoreOps.Api.Common;

namespace StoreOps.Api.Payments;

public static class PaymentErrors
{
    // No Stripe keys yet: checkout and refunds are closed, everything else works
    public static readonly ApiError NotConfigured = new(StatusCodes.Status503ServiceUnavailable, "PAYMENTS_NOT_CONFIGURED",
        "Payments aren't set up on this store yet.");

    public static readonly ApiError Unavailable = new(StatusCodes.Status503ServiceUnavailable, "PAYMENTS_UNAVAILABLE",
        "We can't take payments right now. Your bag is saved, so please try again in a few minutes.");

    // Stripe refused a call, couldn't be reached or took too long
    public static bool IsPaymentFailure(this Exception error, CancellationToken ct) =>
        error is StripeException or HttpRequestException || (error is TaskCanceledException && !ct.IsCancellationRequested);
}
