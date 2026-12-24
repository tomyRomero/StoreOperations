using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using StoreOps.Api.Domain;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Tests.Infrastructure;

// Stands in for Stripe: remembers what the store asked for, and lets a test play the customer
// (paying) or Stripe (a failing call). Tests need neither a Stripe account nor the network.
public sealed class FakePayments : IPayments
{
    // A flat 8% on products and shipping, so a test can predict the tax
    public const decimal TaxRate = 0.08m;

    // A ZIP code Stripe can't place
    public const string UnknownZip = "00000";

    private readonly ConcurrentDictionary<string, PaymentIntentState> _intents = new();
    private readonly ConcurrentDictionary<string, ReturnedMoney> _returned = new();
    private readonly ConcurrentDictionary<string, bool> _failing = new();

    public ConcurrentBag<string> CustomersCreated { get; } = [];
    public ConcurrentBag<string> Refunds { get; } = [];
    public ConcurrentBag<string> TaxRecordedForOrders { get; } = [];
    public ConcurrentBag<string> TaxReversedForOrders { get; } = [];

    // The Stripe customer each PaymentIntent was made for: null for a guest's
    public ConcurrentDictionary<string, string?> CustomerOfIntent { get; } = new();

    public int PaymentIntentsCreated => _intents.Count;

    public static int TaxOn(int amountCents) => (int)Math.Round(amountCents * TaxRate, MidpointRounding.AwayFromZero);

    // The customer completes the payment in the browser
    public PaymentIntentState Pay(string paymentIntentId) =>
        _intents.AddOrUpdate(paymentIntentId, _ => throw new KeyNotFoundException(paymentIntentId),
            (_, intent) => intent with { Status = PaymentIntentState.Succeeded, AmountReceivedCents = intent.AmountCents });

    public PaymentIntentState IntentOf(string paymentIntentId) => _intents[paymentIntentId];

    // What was refunded or disputed outside the store
    public void Return(string paymentIntentId, int refundedCents = 0, int disputedCents = 0) =>
        _returned[paymentIntentId] = new ReturnedMoney(refundedCents, disputedCents);

    // The next call to this method fails, as if Stripe were briefly down
    public void FailNext(string method) => _failing[method] = true;

    private void FailIfAsked([CallerMemberName] string method = "")
    {
        if (_failing.TryRemove(method, out _))
            throw new HttpRequestException("Stripe is unavailable (simulated).");
    }

    public Task<string> CreateCustomerAsync(int userId, string email, CancellationToken ct)
    {
        var id = $"cus_test_{userId}";
        CustomersCreated.Add(id);
        return Task.FromResult(id);
    }

    public Task<TaxQuote?> CalculateTaxAsync(IReadOnlyList<TaxLine> lines, int shippingCents, PostalAddress shipTo, CancellationToken ct)
    {
        FailIfAsked();
        if (lines.DistinctBy(l => l.VariantId).Count() != lines.Count)
            throw new InvalidOperationException("Stripe refuses two lines with the same reference.");
        return Task.FromResult(shipTo.PostalCode == UnknownZip
            ? null
            : new TaxQuote($"taxcalc_test_{Guid.NewGuid():N}", TaxOn(lines.Sum(l => l.AmountCents) + shippingCents)));
    }

    public Task<PaymentIntentState> CreatePaymentIntentAsync(string? customerId, int amountCents, int? userId, CancellationToken ct)
    {
        var id = $"pi_test_{Guid.NewGuid():N}";
        CustomerOfIntent[id] = customerId;
        return Task.FromResult(_intents[id] = new PaymentIntentState(
            id, $"{id}_secret_test", PaymentIntentState.RequiresPaymentMethod, amountCents, 0));
    }

    public Task<PaymentIntentState> UpdatePaymentIntentAsync(string paymentIntentId, int amountCents, CancellationToken ct)
    {
        var intent = _intents[paymentIntentId];
        if (!intent.CanChangeAmount)
            throw new InvalidOperationException("Stripe refuses to change the amount of a paid PaymentIntent.");
        return Task.FromResult(_intents[paymentIntentId] = intent with { AmountCents = amountCents });
    }

    public Task<PaymentIntentState?> GetPaymentIntentAsync(string paymentIntentId, CancellationToken ct) =>
        Task.FromResult(_intents.GetValueOrDefault(paymentIntentId));

    public IAsyncEnumerable<PaymentIntentState> PaidSinceAsync(DateTime sinceUtc, CancellationToken ct) =>
        _intents.Values.Where(i => i.Status == PaymentIntentState.Succeeded).ToAsyncEnumerable();

    public Task CancelPaymentIntentAsync(string paymentIntentId, CancellationToken ct)
    {
        _intents[paymentIntentId] = _intents[paymentIntentId] with { Status = PaymentIntentState.Canceled };
        return Task.CompletedTask;
    }

    public async Task RefundAsync(string paymentIntentId, CancellationToken ct)
    {
        FailIfAsked();
        Refunds.Add(paymentIntentId);
        var returned = await GetReturnedAsync(paymentIntentId, ct);
        _returned[paymentIntentId] = returned with { RefundedCents = _intents[paymentIntentId].AmountReceivedCents };
    }

    public Task<ReturnedMoney> GetReturnedAsync(string paymentIntentId, CancellationToken ct) =>
        Task.FromResult(_returned.GetValueOrDefault(paymentIntentId, new ReturnedMoney(0, 0)));

    public Task<string> RecordTaxAsync(string calculationId, string orderNumber, CancellationToken ct)
    {
        FailIfAsked();
        TaxRecordedForOrders.Add(orderNumber);
        return Task.FromResult($"taxtxn_test_{orderNumber}");
    }

    public Task ReverseTaxAsync(string taxTransactionId, string orderNumber, CancellationToken ct)
    {
        FailIfAsked();
        TaxReversedForOrders.Add(orderNumber);
        return Task.CompletedTask;
    }
}
