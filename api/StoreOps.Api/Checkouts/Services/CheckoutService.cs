using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using StoreOps.Api.Cart.Models;
using StoreOps.Api.Cart.Services;
using StoreOps.Api.Checkouts.Models;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Demo;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;
using StoreOps.Api.Payments;

namespace StoreOps.Api.Checkouts.Services;

// Turns a cart into a frozen quote tied to one Stripe PaymentIntent: a customer's saved cart, or the one
// a guest built in their browser. Every amount comes from the database and Stripe Tax, never from the
// browser. Starting checkout again (another address, a changed cart, a reload) updates the same quote and
// the same PaymentIntent.
public sealed class CheckoutService(
    AppDbContext db,
    CartService cart,
    IPayments payments,
    OrderPlacement placement,
    IOptions<StripeOptions> stripe,
    DemoMode demo,
    ILogger<CheckoutService> logger)
{
    // A customer, or a guest known by the key in their cookie
    private sealed record Buyer(int? UserId, string? GuestKey, string Email);

    public async Task<(CheckoutResponse? Checkout, ApiError? Error)> StartAsync(int userId, int addressId, CancellationToken ct)
    {
        if (!stripe.Value.IsConfigured)
            return (null, PaymentErrors.NotConfigured);

        var address = await db.UserAddresses.AsNoTracking().SingleOrDefaultAsync(a => a.UserId == userId && a.Id == addressId, ct);
        if (address is null)
            return (null, CheckoutErrors.UnknownAddress);

        // The cart's own rules decide whether it can be bought (in the store, in stock)
        var current = await cart.GetAsync(userId, ct);
        if (current.Lines.Count == 0)
            return (null, CheckoutErrors.CartEmpty);
        if (!current.CanCheckout)
            return (null, CheckoutErrors.CartNotReady);

        var lines = await LinesAsync(current, ct);
        var open = await db.Checkouts
            .Include(c => c.Lines)
            .SingleOrDefaultAsync(c => c.UserId == userId && c.Status == CheckoutStatus.Open, ct);
        var email = await db.Users.Where(u => u.Id == userId).Select(u => u.Email!).SingleAsync(ct);

        return await QuoteAsync(new Buyer(userId, null, email), open, lines, address.Address, ct);
    }

    // Checkout without an account, when the store allows it. The cart and the address come from the
    // browser; the prices don't. Returns the key that makes the checkout the guest's, for their cookie.
    public async Task<(CheckoutResponse? Checkout, string? GuestKey, ApiError? Error)> StartAsGuestAsync(
        GuestCheckoutRequest request, string? guestKey, CancellationToken ct)
    {
        if (!stripe.Value.IsConfigured)
            return (null, null, PaymentErrors.NotConfigured);
        if (!await db.StoreSettings.Select(s => s.GuestCheckout).SingleAsync(ct))
            return (null, null, CheckoutErrors.GuestCheckoutOff);

        // The same rules as a saved cart: in the store, in stock
        var current = await cart.PreviewAsync(request.Items, ct);
        if (current.Lines.Count == 0)
            return (null, null, CheckoutErrors.CartEmpty);
        if (!current.CanCheckout)
            return (null, null, CheckoutErrors.CartNotReady);

        var lines = await LinesAsync(current, ct);
        var open = guestKey is null
            ? null
            : await db.Checkouts
                .Include(c => c.Lines)
                .SingleOrDefaultAsync(c => c.GuestKey == guestKey && c.Status == CheckoutStatus.Open, ct);
        var key = open?.GuestKey ?? RandomNumberGenerator.GetHexString(48, lowercase: true);

        // The demo takes nobody's own details, whatever was sent
        var (email, shipTo) = demo.IsOn
            ? (DemoMode.ShopperEmail, DemoMode.ShopperAddress)
            : (request.Email.Trim(), request.Address.ToPostalAddress());
        var (quote, error) = await QuoteAsync(new Buyer(null, key, email), open, lines, shipTo, ct);
        return (quote, error is null ? key : null, error);
    }

    // The cart as it's quoted: what each variant is called, costs and looks like now
    private async Task<List<CheckoutLine>> LinesAsync(CartResponse cart, CancellationToken ct)
    {
        var quantities = cart.Lines.ToDictionary(l => l.VariantId, l => l.Quantity);
        var ids = quantities.Keys.ToList();
        var lines = await db.ProductVariants
            .Where(v => ids.Contains(v.Id))
            .Select(v => new CheckoutLine
            {
                VariantId = v.Id,
                Variant = v,
                ProductName = v.Product.Name,
                VariantName = v.Name,
                UnitPriceCents = v.PriceCents,
                ImageKey = v.ImageKey ?? v.Product.Photos.OrderBy(f => f.Position).Select(f => f.ImageKey).FirstOrDefault()!,
            })
            .ToListAsync(ct);
        foreach (var line in lines)
            line.Quantity = quantities[line.VariantId];
        // Each line's answer says what light its photo stands in
        await db.Products.Where(p => p.Variants.Any(v => ids.Contains(v.Id))).Include(p => p.Photos).LoadAsync(ct);
        return lines;
    }

    // What the confirmation page shows after Stripe sends the buyer back. Null when the payment isn't one
    // of this customer's or this guest's checkouts.
    public async Task<CheckoutResultResponse?> ResultAsync(int? userId, string? guestKey, string paymentIntentId, CancellationToken ct)
    {
        var mine = await db.Checkouts.AnyAsync(c => c.StripePaymentIntentId == paymentIntentId
            && ((userId != null && c.UserId == userId) || (guestKey != null && c.GuestKey == guestKey)), ct);
        if (!mine)
            return null;

        if (await PlacedAsync(paymentIntentId, ct) is { } placed)
            return placed;

        // No order yet: the webhook hasn't arrived, or the payment didn't go through
        var intent = await payments.GetPaymentIntentAsync(paymentIntentId, ct);
        if (intent?.Status == PaymentIntentState.Succeeded)
        {
            await placement.PlaceAsync(intent.Id, intent.AmountReceivedCents, ct);
            return await PlacedAsync(paymentIntentId, ct);
        }

        return new CheckoutResultResponse(
            intent?.Status is null or PaymentIntentState.RequiresPaymentMethod or PaymentIntentState.Canceled
                ? PaymentResult.Failed
                : PaymentResult.Processing,
            null,
            null,
            []);
    }

    private async Task<CheckoutResultResponse?> PlacedAsync(string paymentIntentId, CancellationToken ct)
    {
        var order = await db.Orders
            .Where(o => o.StripePaymentIntentId == paymentIntentId)
            .Select(o => new { o.OrderNumber, o.Status, o.UserId, o.AccessToken, VariantIds = o.Lines.Select(l => l.VariantId).ToList() })
            .SingleOrDefaultAsync(ct);
        return order is null
            ? null
            : new CheckoutResultResponse(
                order.Status == OrderStatus.Refunded ? PaymentResult.Refunded : PaymentResult.Paid,
                order.OrderNumber,
                // A guest reaches the order through its private link
                order.UserId is null ? order.AccessToken : null,
                order.VariantIds);
    }

    private async Task<(CheckoutResponse? Checkout, ApiError? Error)> QuoteAsync(
        Buyer buyer, Checkout? checkout, List<CheckoutLine> lines, PostalAddress shipTo, CancellationToken ct)
    {
        try
        {
            return await SaveQuoteAsync(buyer, checkout, lines, shipTo, ct);
        }
        catch (Exception error) when (error.IsPaymentFailure(ct))
        {
            logger.LogError(error, "Starting checkout failed at Stripe");
            return (null, PaymentErrors.Unavailable);
        }
    }

    // Prices the lines for the address and saves the quote: a new checkout with a new PaymentIntent, or
    // the buyer's open one updated, keeping its PaymentIntent while Stripe can still use it
    private async Task<(CheckoutResponse? Checkout, ApiError? Error)> SaveQuoteAsync(
        Buyer buyer, Checkout? checkout, List<CheckoutLine> lines, PostalAddress shipTo, CancellationToken ct)
    {
        var settings = await db.StoreSettings.AsNoTracking().SingleAsync(ct);
        var subtotal = lines.Sum(l => l.UnitPriceCents * l.Quantity);
        var shipping = settings.FreeShippingThresholdCents is { } threshold && subtotal >= threshold ? 0 : settings.ShippingFlatRateCents;
        var tax = await payments.CalculateTaxAsync(
            lines.Select(l => new TaxLine(l.VariantId, l.UnitPriceCents * l.Quantity, l.Quantity)).ToList(),
            shipping, shipTo, ct);
        if (tax is null)
            return (null, CheckoutErrors.AddressNotTaxable);
        var total = subtotal + shipping + tax.TaxCents;

        // A payment that was cancelled, or that Stripe no longer has, can never be paid: it's replaced
        var intent = checkout is null ? null : await payments.GetPaymentIntentAsync(checkout.StripePaymentIntentId, ct);
        if (intent is null or { Status: PaymentIntentState.Canceled })
        {
            var customerId = buyer.UserId is { } userId ? await StripeCustomerIdAsync(userId, ct) : null;
            intent = await payments.CreatePaymentIntentAsync(customerId, total, buyer.UserId, ct);
        }
        // Once the buyer has paid (or is paying), the quote is final
        else if (!intent.CanChangeAmount)
        {
            return (null, CheckoutErrors.PaymentInProgress);
        }
        else
        {
            intent = await payments.UpdatePaymentIntentAsync(intent.Id, total, ct);
        }

        if (checkout is null)
        {
            checkout = new Checkout
            {
                UserId = buyer.UserId,
                GuestKey = buyer.GuestKey,
                Email = buyer.Email,
                StripePaymentIntentId = intent.Id,
                StripeTaxCalculationId = tax.CalculationId,
                ShipTo = shipTo,
            };
            db.Checkouts.Add(checkout);
        }
        else
        {
            checkout.StripePaymentIntentId = intent.Id;
            checkout.StripeTaxCalculationId = tax.CalculationId;
            checkout.ShipTo = shipTo;
            checkout.Email = buyer.Email;
        }

        checkout.SubtotalCents = subtotal;
        checkout.ShippingCents = shipping;
        checkout.TaxCents = tax.TaxCents;
        checkout.TotalCents = total;
        ReplaceLines(checkout, lines);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return (null, CheckoutErrors.CheckoutChanged);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            // Another tab opened a checkout at the same moment. Its PaymentIntent wins; ours is cancelled.
            await payments.CancelPaymentIntentAsync(intent.Id, ct);
            return (null, CheckoutErrors.CheckoutChanged);
        }

        return (ToResponse(checkout, intent.ClientSecret), null);
    }

    // The Stripe customer is created at the first checkout and kept on the account
    private async Task<string> StripeCustomerIdAsync(int userId, CancellationToken ct)
    {
        var user = await db.Users.SingleAsync(u => u.Id == userId, ct);
        return user.StripeCustomerId ??= await payments.CreateCustomerAsync(userId, user.Email!, ct);
    }

    // Updates the quote's lines in place: lines keyed by variant, so a variant keeps its row
    private static void ReplaceLines(Checkout checkout, List<CheckoutLine> lines)
    {
        var wanted = lines.ToDictionary(l => l.VariantId);
        checkout.Lines.RemoveAll(l => !wanted.ContainsKey(l.VariantId));

        foreach (var line in lines)
        {
            var existing = checkout.Lines.Find(l => l.VariantId == line.VariantId);
            if (existing is null)
            {
                checkout.Lines.Add(line);
                continue;
            }

            existing.ProductName = line.ProductName;
            existing.VariantName = line.VariantName;
            existing.UnitPriceCents = line.UnitPriceCents;
            existing.ImageKey = line.ImageKey;
            existing.Quantity = line.Quantity;
        }
    }

    private static CheckoutResponse ToResponse(Checkout checkout, string clientSecret) => new(
        checkout.Id,
        clientSecret,
        checkout.Lines
            .OrderBy(l => l.VariantId)
            .Select(l =>
            {
                var photo = l.Variant.PhotoOf(l.ImageKey);
                return new CheckoutLineResponse(
                    l.VariantId, l.Variant.ProductId, l.ProductName, l.VariantName, l.UnitPriceCents, l.Quantity, l.UnitPriceCents * l.Quantity,
                    ImageKeys.UrlFor(l.ImageKey), photo?.Light, photo?.IsCutOut ?? false);
            })
            .ToList(),
        checkout.ShipTo,
        checkout.SubtotalCents,
        checkout.ShippingCents,
        checkout.TaxCents,
        checkout.TotalCents);
}
