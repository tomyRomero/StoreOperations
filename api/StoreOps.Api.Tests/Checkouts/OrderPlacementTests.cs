using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;
using StoreOps.Api.Payments;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Checkouts;

// The Stripe webhook turning a paid checkout into an order
public class OrderPlacementTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_paid_checkout_becomes_an_order()
    {
        var sale = await api.PaidCheckoutAsync(priceCents: 1500, quantity: 2, stock: 5);

        var response = await StripeEvents.SendAsync(api.Factory.CreateClient(), StripeEvents.PaymentSucceeded(sale.Intent));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await using var db = api.CreateContext();
        var order = await db.Orders.Include(o => o.Lines).Include(o => o.StatusHistory)
            .SingleAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct);
        Assert.Matches("^[2-9A-HJ-NP-Z]{8}$", order.OrderNumber);
        Assert.Equal(OrderStatus.Pending, order.Status);
        Assert.Equal(sale.Intent.AmountCents, order.TotalCents);
        Assert.Equal(3000, order.SubtotalCents);
        var line = Assert.Single(order.Lines);
        Assert.Equal((sale.VariantId, 2, 1500, 3000), (line.VariantId, line.Quantity, line.UnitPriceCents, line.LineTotalCents));
        Assert.Null(Assert.Single(order.StatusHistory).ChangedByUserId);
        Assert.Equal($"taxtxn_test_{order.OrderNumber}", order.StripeTaxTransactionId);

        Assert.Equal(3, await StockOfAsync(sale.VariantId));
        Assert.False(await db.CartItems.AnyAsync(i => i.VariantId == sale.VariantId, Ct));
        Assert.Equal(CheckoutStatus.Completed, await db.Checkouts.Where(c => c.StripePaymentIntentId == sale.Intent.Id).Select(c => c.Status).SingleAsync(Ct));
        Assert.True(await db.ActivityLog.AnyAsync(e => e.Action == ActivityAction.OrderCreated && e.EntityId == order.Id, Ct));

        var result = await ResultAsync(sale);
        Assert.Equal("paid", result.GetProperty("result").GetString());
        Assert.Equal(order.OrderNumber, result.GetProperty("orderNumber").GetString());
    }

    [Fact]
    public async Task A_webhook_delivered_again_or_twice_at_once_creates_exactly_one_order()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);
        var payload = StripeEvents.PaymentSucceeded(sale.Intent);

        var responses = await Task.WhenAll(
            StripeEvents.SendAsync(api.Factory.CreateClient(), payload),
            StripeEvents.SendAsync(api.Factory.CreateClient(), payload));
        var later = await StripeEvents.SendAsync(api.Factory.CreateClient(), payload);

        Assert.All(responses.Append(later), r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        await using var db = api.CreateContext();
        Assert.Equal(1, await db.Orders.CountAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct));
        Assert.Equal(4, await StockOfAsync(sale.VariantId));
    }

    [Fact]
    public async Task If_the_last_item_sold_meanwhile_the_payment_is_refunded()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 2, stock: 5);
        // Someone else bought most of it between this customer's checkout and payment
        await SetStockAsync(sale.VariantId, 1);

        await StripeEvents.SendAsync(api.Factory.CreateClient(), StripeEvents.PaymentSucceeded(sale.Intent));

        await using var db = api.CreateContext();
        var order = await db.Orders.Include(o => o.StatusHistory).SingleAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct);
        Assert.Equal(OrderStatus.Refunded, order.Status);
        Assert.Contains("sold out", order.StatusHistory.Single(s => s.Status == OrderStatus.Refunded).Note);
        Assert.Contains(sale.Intent.Id, api.Payments.Refunds);
        Assert.Equal(1, await StockOfAsync(sale.VariantId));
        // The cart stays, so the customer can try again, and no tax is recorded for money given back
        Assert.True(await db.CartItems.AnyAsync(i => i.VariantId == sale.VariantId, Ct));
        Assert.DoesNotContain(order.OrderNumber, api.Payments.TaxRecordedForOrders);
        Assert.Equal("refunded", (await ResultAsync(sale)).GetProperty("result").GetString());
    }

    [Fact]
    public async Task Two_shoppers_paying_for_the_last_medium_cannot_both_get_it()
    {
        var sweater = await api.AddSweaterAsync(mediums: 1, larges: 5);
        var sales = new List<Sale>();
        for (var i = 0; i < 2; i++)
        {
            var shopper = await api.CreateCustomerClientAsync();
            await shopper.PostAsJsonAsync("/api/cart/items", new { variantId = sweater.Medium, quantity = 1 }, Ct);
            sales.Add(await api.PayForCartAsync(shopper, sweater.Medium));
        }

        await Task.WhenAll(sales.Select(api.WebhookArrivesAsync));

        await using var db = api.CreateContext();
        var intents = sales.Select(s => s.Intent.Id).ToList();
        var statuses = await db.Orders.Where(o => intents.Contains(o.StripePaymentIntentId)).Select(o => o.Status).ToListAsync(Ct);
        Assert.Equal([OrderStatus.Pending, OrderStatus.Refunded], statuses.Order());
        Assert.Single(api.Payments.Refunds, intents.Contains);
        Assert.Equal(0, await StockOfAsync(sweater.Medium));
        Assert.Equal(5, await StockOfAsync(sweater.Large));
    }

    [Fact]
    public async Task When_one_line_sold_out_the_stock_taken_for_the_others_is_put_back()
    {
        var customer = await api.CreateCustomerClientAsync();
        var plenty = await api.AddVariantAsync(stock: 10);
        var scarce = await api.AddVariantAsync(stock: 1);
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId = plenty, quantity = 3 }, Ct);
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId = scarce, quantity = 1 }, Ct);
        var sale = await api.PayForCartAsync(customer, plenty);
        await SetStockAsync(scarce, 0);

        await StripeEvents.SendAsync(api.Factory.CreateClient(), StripeEvents.PaymentSucceeded(sale.Intent));

        Assert.Equal(10, await StockOfAsync(plenty));
        Assert.Equal(0, await StockOfAsync(scarce));
    }

    [Fact]
    public async Task A_payment_that_does_not_match_its_quote_is_refunded()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);

        await StripeEvents.SendAsync(api.Factory.CreateClient(),
            StripeEvents.PaymentSucceeded(sale.Intent, amountReceivedCents: sale.Intent.AmountCents - 100));

        await using var db = api.CreateContext();
        var order = await db.Orders.SingleAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct);
        Assert.Equal(OrderStatus.Refunded, order.Status);
        Assert.Contains(sale.Intent.Id, api.Payments.Refunds);
        Assert.Equal(5, await StockOfAsync(sale.VariantId));
    }

    [Fact]
    public async Task If_recording_tax_fails_the_order_stands_and_the_tax_is_recorded_later()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);
        api.Payments.FailNext(nameof(IPayments.RecordTaxAsync));

        await api.WebhookArrivesAsync(sale);
        await api.RecoverPaymentsAsync();

        await using var db = api.CreateContext();
        var order = await db.Orders.SingleAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct);
        Assert.Equal($"taxtxn_test_{order.OrderNumber}", order.StripeTaxTransactionId);
        Assert.Equal(4, await StockOfAsync(sale.VariantId));
    }

    [Fact]
    public async Task Events_without_stripes_signature_are_refused()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);

        var forged = await StripeEvents.SendAsync(api.Factory.CreateClient(), StripeEvents.PaymentSucceeded(sale.Intent), secret: "whsec_guessed");

        Assert.Equal(HttpStatusCode.BadRequest, forged.StatusCode);
        await using var db = api.CreateContext();
        Assert.False(await db.Orders.AnyAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct));
    }

    [Fact]
    public async Task Other_events_and_other_payments_are_acknowledged_and_ignored()
    {
        var client = api.Factory.CreateClient();
        var stranger = new PaymentIntentState("pi_from_another_app", "secret", PaymentIntentState.Succeeded, 500, 500);

        var otherEvent = await StripeEvents.SendAsync(client, StripeEvents.Other("customer.created"));
        var otherPayment = await StripeEvents.SendAsync(client, StripeEvents.PaymentSucceeded(stranger));

        Assert.Equal(HttpStatusCode.OK, otherEvent.StatusCode);
        Assert.Equal(HttpStatusCode.OK, otherPayment.StatusCode);
        // Not this store's payment: no order, and its money is left alone
        await using var db = api.CreateContext();
        Assert.False(await db.Orders.AnyAsync(o => o.StripePaymentIntentId == stranger.Id, Ct));
        Assert.DoesNotContain(stranger.Id, api.Payments.Refunds);
    }

    [Fact]
    public async Task The_confirmation_page_places_a_paid_order_its_webhook_never_did()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);

        var result = await ResultAsync(sale);
        await api.WebhookArrivesAsync(sale);

        Assert.Equal("paid", result.GetProperty("result").GetString());
        Assert.NotNull(result.GetProperty("orderNumber").GetString());
        // The late webhook finds the order there
        Assert.Equal(4, await StockOfAsync(sale.VariantId));
    }

    [Fact]
    public async Task A_payment_nobody_reported_still_becomes_one_order()
    {
        var sale = await api.PaidCheckoutAsync(quantity: 1, stock: 5);

        await api.RecoverPaymentsAsync();
        await api.RecoverPaymentsAsync();

        await using var db = api.CreateContext();
        Assert.Equal(1, await db.Orders.CountAsync(o => o.StripePaymentIntentId == sale.Intent.Id, Ct));
        Assert.Equal(4, await StockOfAsync(sale.VariantId));
    }

    private static async Task<JsonElement> ResultAsync(Sale sale) =>
        await sale.Customer.GetFromJsonAsync<JsonElement>($"/api/checkout/result?paymentIntentId={sale.Intent.Id}", Ct);

    private async Task<int> StockOfAsync(int variantId)
    {
        await using var db = api.CreateContext();
        return await db.ProductVariants.Where(v => v.Id == variantId).Select(v => v.Stock).SingleAsync(Ct);
    }

    private async Task SetStockAsync(int variantId, int stock)
    {
        await using var db = api.CreateContext();
        await db.ProductVariants.Where(v => v.Id == variantId).ExecuteUpdateAsync(s => s.SetProperty(v => v.Stock, stock), Ct);
    }
}
