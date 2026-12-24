using StoreOps.Api.Domain;

namespace StoreOps.Api.Payments;

public sealed record TaxLine(int VariantId, int AmountCents, int Quantity);

public sealed record TaxQuote(string CalculationId, int TaxCents);

public sealed record PaymentIntentState(string Id, string ClientSecret, string Status, int AmountCents, int AmountReceivedCents)
{
    public const string Succeeded = "succeeded";
    public const string Processing = "processing";
    public const string RequiresPaymentMethod = "requires_payment_method";
    public const string Canceled = "canceled";

    // Stripe only lets the amount change before the customer pays
    public bool CanChangeAmount => Status is RequiresPaymentMethod or "requires_confirmation" or "requires_action";
}

// What has left a payment: money refunded, and money a customer's bank is claiming back or has taken
public sealed record ReturnedMoney(int RefundedCents, int DisputedCents);

// Every Stripe call the store makes, in one place. The real one is StripePayments; tests use a fake,
// so they need neither a Stripe account nor the network.
public interface IPayments
{
    // A Stripe customer is created at a customer's first checkout, not at sign-up. Guests have none.
    Task<string> CreateCustomerAsync(int userId, string email, CancellationToken ct);

    // Null when Stripe can't place the address
    Task<TaxQuote?> CalculateTaxAsync(IReadOnlyList<TaxLine> lines, int shippingCents, PostalAddress shipTo, CancellationToken ct);

    // customerId and userId are null for a guest
    Task<PaymentIntentState> CreatePaymentIntentAsync(string? customerId, int amountCents, int? userId, CancellationToken ct);

    Task<PaymentIntentState> UpdatePaymentIntentAsync(string paymentIntentId, int amountCents, CancellationToken ct);

    // Null when Stripe has no such payment
    Task<PaymentIntentState?> GetPaymentIntentAsync(string paymentIntentId, CancellationToken ct);

    // Every payment that went through since then, whether or not its webhook arrived
    IAsyncEnumerable<PaymentIntentState> PaidSinceAsync(DateTime sinceUtc, CancellationToken ct);

    Task CancelPaymentIntentAsync(string paymentIntentId, CancellationToken ct);

    // Safe to repeat: a second call for the same payment refunds nothing more
    Task RefundAsync(string paymentIntentId, CancellationToken ct);

    Task<ReturnedMoney> GetReturnedAsync(string paymentIntentId, CancellationToken ct);

    // Commits the tax calculation as a Stripe tax transaction, so the tax is on record. Returns its id.
    Task<string> RecordTaxAsync(string calculationId, string orderNumber, CancellationToken ct);

    // Reverses a recorded tax transaction in full after a refund, so tax reports don't count the sale.
    // Safe to repeat: a second call returns the first reversal.
    Task ReverseTaxAsync(string taxTransactionId, string orderNumber, CancellationToken ct);
}
