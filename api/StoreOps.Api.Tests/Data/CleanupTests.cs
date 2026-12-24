using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;
using StoreOps.Api.Payments;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Data;

// What the daily cleanup deletes, and what it leaves alone
public class CleanupTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Only_emails_sent_more_than_30_days_ago_are_deleted()
    {
        await using var db = api.CreateContext();
        db.EmailOutbox.AddRange(
            NewEmail("Sent long ago", EmailStatus.Sent, sentDaysAgo: 31),
            NewEmail("Sent lately", EmailStatus.Sent, sentDaysAgo: 29),
            NewEmail("Never sent", EmailStatus.Failed),
            NewEmail("Not sent yet", EmailStatus.Pending));
        await db.SaveChangesAsync(Ct);

        await api.CleanUpAsync();

        var left = await db.EmailOutbox.Where(m => m.ToAddress == "test@example.test").OrderBy(m => m.Subject).Select(m => m.Subject).ToListAsync(Ct);
        Assert.Equal(["Never sent", "Not sent yet", "Sent lately"], left);
    }

    [Fact]
    public async Task Old_checkouts_are_deleted_and_a_paid_one_becomes_its_order()
    {
        var unpaid = await AddCheckoutAsync(daysOld: 31);
        var finished = await AddCheckoutAsync(daysOld: 31, CheckoutStatus.Completed);
        var recent = await AddCheckoutAsync(daysOld: 29);
        var paid = await AddCheckoutAsync(daysOld: 31);
        api.Payments.Pay(paid);

        await api.CleanUpAsync();

        await using var db = api.CreateContext();
        var left = await db.Checkouts.Select(c => c.StripePaymentIntentId).ToListAsync(Ct);
        Assert.Contains(recent, left);
        Assert.True(await db.Orders.AnyAsync(o => o.StripePaymentIntentId == paid, Ct));
        Assert.DoesNotContain(finished, left);
        Assert.DoesNotContain(unpaid, left);
        Assert.Equal(PaymentIntentState.Canceled, api.Payments.IntentOf(unpaid).Status);
    }

    private static EmailOutboxMessage NewEmail(string subject, EmailStatus status, int? sentDaysAgo = null) => new()
    {
        Kind = EmailKind.OrderConfirmation,
        ToAddress = "test@example.test",
        Subject = subject,
        HtmlBody = "<p>Hello</p>",
        TextBody = "Hello",
        Status = status,
        CreatedAtUtc = DateTime.UtcNow.AddDays(-40),
        NextAttemptAtUtc = DateTime.UtcNow.AddDays(-40),
        SentAtUtc = sentDaysAgo is { } days ? DateTime.UtcNow.AddDays(-days) : null,
    };

    // A guest's checkout, last touched that long ago. Returns its payment's id.
    private async Task<string> AddCheckoutAsync(int daysOld, CheckoutStatus status = CheckoutStatus.Open)
    {
        var touched = DateTime.UtcNow.AddDays(-daysOld);
        var intent = await api.Payments.CreatePaymentIntentAsync(customerId: null, amountCents: 1000, userId: null, Ct);
        var checkout = new Checkout
        {
            GuestKey = $"{Guid.NewGuid():N}{Guid.NewGuid():N}"[..48],
            Email = "guest@example.test",
            Status = status,
            CompletedAtUtc = status == CheckoutStatus.Completed ? touched : null,
            StripePaymentIntentId = intent.Id,
            StripeTaxCalculationId = "taxcalc_test",
            ShipTo = new PostalAddress("Test guest", "1 Test Street", null, "Springfield", "IL", "62701", "US"),
            SubtotalCents = 1000,
            TotalCents = 1000,
            Lines = [new CheckoutLine { VariantId = await api.AddVariantAsync(), ProductName = "Test", VariantName = "", UnitPriceCents = 1000, ImageKey = "test.jpg", Quantity = 1 }],
        };

        await using var db = api.CreateContext();
        db.Checkouts.Add(checkout);
        await db.SaveChangesAsync(Ct);
        // Saving sets the time to now
        await db.Checkouts.Where(c => c.Id == checkout.Id).ExecuteUpdateAsync(s => s.SetProperty(c => c.UpdatedAtUtc, touched), Ct);
        return intent.Id;
    }
}
