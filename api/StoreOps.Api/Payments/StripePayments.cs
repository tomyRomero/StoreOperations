using System.Globalization;
using System.Runtime.CompilerServices;
using Microsoft.Extensions.Options;
using Stripe;
using Stripe.Tax;
using StoreOps.Api.Demo;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Payments;

// The store's Stripe calls. Amounts are USD cents and prices are tax-exclusive (tax is added on top).
// Stripe.net retries network failures itself, sending an idempotency key with each retry, so a
// dropped connection never creates a second customer, payment or refund. A key of our own would also
// replay a failure for a day, so only the tax records have one: it returns the first one's id.
public sealed class StripePayments(IOptions<StripeOptions> options, DemoMode demo) : IPayments
{
    private const string Currency = "usd";
    private const int PageSize = 100;

    private readonly Lazy<StripeClient> _client = new(() => new StripeClient(
        options.Value.IsConfigured ? options.Value.SecretKey : throw new InvalidOperationException("Stripe is not set up.")));

    private StripeClient Client => _client.Value;

    public async Task<string> CreateCustomerAsync(int userId, string email, CancellationToken ct)
    {
        var customer = await new CustomerService(Client).CreateAsync(new CustomerCreateOptions
        {
            Email = email,
            Metadata = new Dictionary<string, string> { ["user_id"] = Id(userId) },
        }, cancellationToken: ct);
        return customer.Id;
    }

    // Shipping is part of the calculation, so Stripe applies each location's rule for taxing it
    public async Task<TaxQuote?> CalculateTaxAsync(
        IReadOnlyList<TaxLine> lines, int shippingCents, PostalAddress shipTo, CancellationToken ct)
    {
        var request = new CalculationCreateOptions
        {
            Currency = Currency,
            CustomerDetails = new CalculationCustomerDetailsOptions
            {
                AddressSource = "shipping",
                Address = new AddressOptions
                {
                    Line1 = shipTo.Line1,
                    Line2 = shipTo.Line2,
                    City = shipTo.City,
                    State = shipTo.State,
                    PostalCode = shipTo.PostalCode,
                    Country = shipTo.CountryCode,
                },
            },
            LineItems = lines.Select(line => new CalculationLineItemOptions
            {
                // The line's total, not the unit price
                Amount = line.AmountCents,
                Quantity = line.Quantity,
                // Stripe wants a different one for each line
                Reference = $"variant-{Id(line.VariantId)}",
                TaxBehavior = "exclusive",
            }).ToList(),
            ShippingCost = new CalculationShippingCostOptions { Amount = shippingCents, TaxBehavior = "exclusive" },
        };

        try
        {
            var calculation = await new CalculationService(Client).CreateAsync(request, cancellationToken: ct);
            return new TaxQuote(calculation.Id, checked((int)calculation.TaxAmountExclusive));
        }
        catch (StripeException error) when (error.StripeError?.Code is "customer_tax_location_invalid" or "shipping_address_invalid"
            or "invalid_tax_location" or "postal_code_invalid")
        {
            return null;
        }
    }

    public async Task<PaymentIntentState> CreatePaymentIntentAsync(string? customerId, int amountCents, int? userId, CancellationToken ct)
    {
        // No setup_future_usage, so the card isn't saved to the customer
        var intent = await new PaymentIntentService(Client).CreateAsync(new PaymentIntentCreateOptions
        {
            Amount = amountCents,
            Currency = Currency,
            Customer = customerId,
            // Every other way to pay leads to an account of the visitor's own, so the demo takes cards only
            AutomaticPaymentMethods = demo.IsOn ? null : new PaymentIntentAutomaticPaymentMethodsOptions { Enabled = true },
            PaymentMethodTypes = demo.IsOn ? ["card"] : null,
            // Only a reference; the webhook finds the checkout by the PaymentIntent's own id
            Metadata = userId is { } id ? new Dictionary<string, string> { ["user_id"] = Id(id) } : null,
        }, cancellationToken: ct);
        return State(intent);
    }

    public async Task<PaymentIntentState> UpdatePaymentIntentAsync(string paymentIntentId, int amountCents, CancellationToken ct) =>
        State(await new PaymentIntentService(Client).UpdateAsync(
            paymentIntentId, new PaymentIntentUpdateOptions { Amount = amountCents }, cancellationToken: ct));

    public async Task<PaymentIntentState?> GetPaymentIntentAsync(string paymentIntentId, CancellationToken ct)
    {
        try
        {
            return State(await new PaymentIntentService(Client).GetAsync(paymentIntentId, cancellationToken: ct));
        }
        catch (StripeException error) when (error.StripeError?.Code == "resource_missing")
        {
            return null;
        }
    }

    public async IAsyncEnumerable<PaymentIntentState> PaidSinceAsync(
        DateTime sinceUtc, [EnumeratorCancellation] CancellationToken ct)
    {
        var events = new EventService(Client).ListAutoPagingAsync(new EventListOptions
        {
            Type = EventTypes.PaymentIntentSucceeded,
            Created = new DateRangeOptions { GreaterThanOrEqual = sinceUtc },
            Limit = PageSize,
        }, cancellationToken: ct);
        await foreach (var paid in events)
            if (paid.Data.Object is PaymentIntent intent)
                yield return State(intent);
    }

    public async Task CancelPaymentIntentAsync(string paymentIntentId, CancellationToken ct) =>
        await new PaymentIntentService(Client).CancelAsync(paymentIntentId, cancellationToken: ct);

    public async Task RefundAsync(string paymentIntentId, CancellationToken ct)
    {
        try
        {
            // No amount: whatever is left of the payment
            await new RefundService(Client).CreateAsync(
                new RefundCreateOptions { PaymentIntent = paymentIntentId }, cancellationToken: ct);
        }
        catch (StripeException error) when (error.StripeError?.Code == "charge_already_refunded")
        {
            // Refunded by an earlier attempt: nothing left to do
        }
    }

    public async Task<ReturnedMoney> GetReturnedAsync(string paymentIntentId, CancellationToken ct)
    {
        var refunds = await new RefundService(Client).ListAsync(
            new RefundListOptions { PaymentIntent = paymentIntentId, Limit = PageSize }, cancellationToken: ct);
        var disputes = await new DisputeService(Client).ListAsync(
            new DisputeListOptions { PaymentIntent = paymentIntentId, Limit = PageSize }, cancellationToken: ct);
        return new ReturnedMoney(
            checked((int)refunds.Where(r => r.Status is not ("failed" or "canceled")).Sum(r => r.Amount)),
            checked((int)disputes.Where(d => d.Status is not ("won" or "warning_closed" or "prevented")).Sum(d => d.Amount)));
    }

    public async Task<string> RecordTaxAsync(string calculationId, string orderNumber, CancellationToken ct)
    {
        var transaction = await new TransactionService(Client).CreateFromCalculationAsync(
            new TransactionCreateFromCalculationOptions { Calculation = calculationId, Reference = orderNumber },
            new RequestOptions { IdempotencyKey = $"tax-for-order-{orderNumber}" }, ct);
        return transaction.Id;
    }

    public async Task ReverseTaxAsync(string taxTransactionId, string orderNumber, CancellationToken ct) =>
        await new TransactionService(Client).CreateReversalAsync(
            new TransactionCreateReversalOptions
            {
                Mode = "full",
                OriginalTransaction = taxTransactionId,
                Reference = $"{orderNumber}-refund",
            },
            new RequestOptions { IdempotencyKey = $"tax-reversal-for-order-{orderNumber}" }, ct);

    private static PaymentIntentState State(PaymentIntent intent) => new(
        intent.Id, intent.ClientSecret, intent.Status, checked((int)intent.Amount), checked((int)intent.AmountReceived));

    private static string Id(int id) => id.ToString(CultureInfo.InvariantCulture);
}
