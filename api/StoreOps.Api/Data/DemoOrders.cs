using System.Security.Cryptography;
using StoreOps.Api.Checkouts.Services;
using StoreOps.Api.Common;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Data;

// The demo store's customers and what they ordered in the last two months, up to last night. The draws are
// always the same ones, so each run gives the same orders and only their dates move.
public sealed class DemoOrders(IReadOnlyDictionary<string, Product> products, StoreSettings settings, int adminId, DateOnly today)
{
    // From two months ago to yesterday
    private static readonly int[] OrdersPerDay =
    [
        1, 0, 1, 2, 0, 1, 1, 3, 0, 1, 1, 0, 2, 2, 1, 0, 1, 2, 3, 1, 0, 1, 1, 2, 0, 3, 1, 1, 2, 1,
        2, 1, 0, 3, 2, 1, 4, 5, 2, 1, 1, 2, 3, 0, 2, 4, 2, 1, 3, 2, 1, 2, 5, 3, 1, 2, 4, 3, 2, 3,
    ];

    // Half of what people buy. The rest is anything in the store.
    private static readonly string[] BestSellers =
        ["Dipped mug", "Dome table lamp", "Hearth speaker", "Pocket speaker", "Weekday tote", "Day cream", "Brass taper holders"];

    // One for each account. Guests have other names, so none is taken for a customer who came back.
    private static readonly string[] CustomerNames =
        ["June", "Mateo", "Ingrid", "Tariq", "Keiko", "Jonah", "Amara", "Luca", "Saoirse", "Nikhil", "Greta", "Emeka", "Wren"];

    // This list and the next ones have different lengths, so the same name, town and street don't meet again
    private static readonly string[] GuestNames =
    [
        "Dmitri", "Paloma", "Hugo", "Leila", "Soren", "Odette", "Rafael", "Mei", "Casper", "Yusuf", "Nadia", "Tobias",
        "Priya", "Anton", "Noor", "Felix", "Isolde", "Elias", "Marisol",
    ];

    private static readonly string[] LastNames =
    [
        "Albright", "Quintero", "Halvorsen", "Mansour", "Fujita", "Whitlock", "Okafor", "Bellini", "Brannigan", "Raman", "Lindqvist", "Adeyemi",
        "Ashdown", "Baranek", "Serrano", "Castellan", "Karimi", "Nygaard", "Beaumont", "Duarte", "Zhou", "Vandermeer", "Demir",
    ];

    private static readonly string[] Streets =
    [
        "Tamarack Street", "Quince Lane", "Harbor Street", "Linden Avenue", "Copper Street", "Orchard Row",
        "Fieldstone Road", "Heron Lane", "Juniper Street", "Millrace Road", "Sparrow Court",
    ];

    // TaxRate is in hundredths of a percent. Every state here that taxes goods taxes their shipping too.
    private sealed record Town(string City, string State, string PostalCode, int TaxRate);

    private static readonly Town[] Towns =
    [
        new("Madison", "WI", "53703", 550), new("Portland", "OR", "97205", 0), new("Austin", "TX", "78704", 825),
        new("Savannah", "GA", "31401", 700), new("Bozeman", "MT", "59715", 0), new("Asheville", "NC", "28801", 700),
        new("New Haven", "CT", "06511", 635), new("Louisville", "KY", "40204", 600), new("Portsmouth", "NH", "03801", 0),
        new("Bloomington", "IN", "47401", 700), new("Omaha", "NE", "68102", 700), new("Eugene", "OR", "97401", 0),
        new("Knoxville", "TN", "37902", 925), new("Cleveland", "OH", "44113", 800), new("Wilmington", "DE", "19801", 0),
        new("San Antonio", "TX", "78205", 825), new("Durham", "NC", "27701", 750),
    ];

    private sealed record Buyer(string Email, PostalAddress Address, int TaxRate, ApplicationUser? Account);

    private readonly Random random = new(1760);
    private readonly TimeZoneInfo zone = TimeZoneInfo.FindSystemTimeZoneById(settings.TimeZoneId);
    private readonly List<Buyer> customers = [];
    private int people;

    public List<Order> Create()
    {
        List<Order> orders = [];
        var day = today.AddDays(-OrdersPerDay.Length);
        foreach (var count in OrdersPerDay)
        {
            var times = Enumerable.Range(0, count).Select(_ => At(day, fromHour: 8, toHour: 23)).Order().ToList();
            foreach (var placedAtUtc in times)
            {
                var order = NewOrder(orders.Count + 1, placedAtUtc);
                Handle(order, orders.Count + 1, day);
                orders.Add(order);
            }
            day = day.AddDays(1);
        }
        return orders;
    }

    private Order NewOrder(int number, DateTime placedAtUtc)
    {
        var buyer = NextBuyer(number, placedAtUtc);
        var lines = NextLines(placedAtUtc);
        var subtotal = lines.Sum(l => l.UnitPriceCents * l.Quantity);
        var shipping = subtotal >= settings.FreeShippingThresholdCents ? 0 : settings.ShippingFlatRateCents;
        var tax = Tax(subtotal + shipping, buyer.TaxRate);

        return new Order
        {
            OrderNumber = random.GetString(OrderPlacement.OrderNumberAlphabet, 8),
            User = buyer.Account,
            Email = buyer.Email,
            AccessToken = buyer.Account is null ? RandomNumberGenerator.GetHexString(48, lowercase: true) : null,
            ShipTo = buyer.Address,
            SubtotalCents = subtotal,
            ShippingCents = shipping,
            TaxCents = tax,
            TotalCents = subtotal + shipping + tax,
            // Nothing was paid at Stripe, so these don't look like its ids
            StripePaymentIntentId = $"demo_{number:0000}",
            StripeTaxCalculationId = $"demo_{number:0000}",
            PlacedAtUtc = placedAtUtc,
            Lines = lines,
            StatusHistory = [new OrderStatusChange { Status = OrderStatus.Pending, ChangedAtUtc = placedAtUtc }],
        };
    }

    // Of eight orders, one is from someone who makes an account for it, two are from customers who come back,
    // and five are from guests
    private Buyer NextBuyer(int number, DateTime placedAtUtc)
    {
        var makesAccount = number % 8 == 1;
        if (number % 4 == 3)
            return customers[random.Next(customers.Count)];

        var n = people++;
        var firstName = makesAccount ? CustomerNames[customers.Count] : GuestNames[n % GuestNames.Length];
        var name = $"{firstName} {LastNames[n % LastNames.Length]}";
        var email = n == 0 ? DevSeeder.CustomerEmail : $"{name.ToLowerInvariant().Replace(' ', '.')}@example.com";
        var town = Towns[n % Towns.Length];
        var address = new PostalAddress(
            name, $"{112 + n * 37 % 800} {Streets[n % Streets.Length]}", n % 4 == 3 ? $"Apt {n % 9 + 1}" : null,
            town.City, town.State, town.PostalCode, "US");
        var account = makesAccount
            ? new ApplicationUser { UserName = firstName.ToLowerInvariant(), Email = email, EmailConfirmed = true, CreatedAtUtc = placedAtUtc.AddMinutes(-6) }
            : null;

        var buyer = new Buyer(email, address, town.TaxRate, account);
        if (makesAccount)
            customers.Add(buyer);
        return buyer;
    }

    // One to three products that were in the store by then, at the price they're sold for
    private List<OrderLine> NextLines(DateTime placedAtUtc)
    {
        var inStore = products.Values.Where(p => p.CreatedAtUtc < placedAtUtc).ToList();
        var bought = Enumerable.Range(0, Math.Max(1, random.Next(4)))
            .Select(_ => random.Next(2) == 0 ? products[BestSellers[random.Next(BestSellers.Length)]] : inStore[random.Next(inStore.Count)])
            .Distinct();

        return bought.Select(product =>
        {
            var variant = product.Variants[random.Next(product.Variants.Count)];
            return new OrderLine
            {
                Variant = variant,
                ProductName = product.Name,
                VariantName = variant.Name,
                UnitPriceCents = variant.PriceCents,
                ImageKey = variant.ImageKey ?? product.Photos[0].ImageKey,
                Quantity = variant.PriceCents < 4000 ? random.Next(1, 4) : 1,
            };
        }).ToList();
    }

    // What the store did with an order since, up to last night: a few are cancelled, sent back, or refunded in part
    private void Handle(Order order, int number, DateOnly placedOn)
    {
        var shipsOn = placedOn.AddDays(number % 3 == 0 ? 3 : 1);
        var arrivesOn = shipsOn.AddDays(random.Next(2, 6));
        var (shippedAt, arrivedAt, returnedAt) = (At(shipsOn, 9, 16), At(arrivesOn, 10, 18), At(arrivesOn.AddDays(5), 9, 16));

        if (number % 24 == 11)
        {
            Move(OrderStatus.Cancelled, order.PlacedAtUtc.AddMinutes(50), "Cancelled before it left, as you asked.");
        }
        else
        {
            Move(OrderStatus.Shipped, shippedAt);
            Move(OrderStatus.Delivered, arrivedAt);
            if (number % 20 == 6)
                Move(OrderStatus.Refunded, returnedAt, "Your return arrived. Thank you for sending it back.");
        }

        if (order.Status is OrderStatus.Cancelled or OrderStatus.Refunded)
            order.RefundedCents = order.TotalCents;
        else if (order.Status is OrderStatus.Delivered && order.Lines.Count > 1 && number % 11 == 0)
        {
            // One thing sent back, with its share of the tax
            var price = order.Lines[0].UnitPriceCents;
            order.RefundedCents = price + (int)Math.Round((decimal)order.TaxCents * price / (order.SubtotalCents + order.ShippingCents));
        }

        void Move(OrderStatus next, DateTime atUtc, string? note = null)
        {
            if (atUtc >= StoreDays.StartUtc(today, zone))
                return;

            order.ChangeStatus(next, atUtc, adminId, note);
            if (next is OrderStatus.Shipped)
            {
                // They start as the carriers' own examples do, so they are nobody's parcel
                var parcel = number * 10_472_961L;
                (order.Carrier, order.TrackingNumber) = order.SubtotalCents >= settings.FreeShippingThresholdCents
                    ? (Carrier.Ups, $"1Z999AA10{parcel % 1_000_000_000:000000000}")
                    : (Carrier.Usps, $"94001000000000{parcel % 100_000_000:00000000}");
                order.EstimatedDeliveryDate = arrivesOn;
            }
        }
    }

    private static int Tax(int cents, int rate) => (int)Math.Round(cents * rate / 10_000m, MidpointRounding.AwayFromZero);

    // A moment between two hours of the store's day
    private DateTime At(DateOnly day, int fromHour, int toHour) =>
        StoreDays.StartUtc(day, zone).AddMinutes(random.Next(fromHour * 60, toHour * 60));
}
