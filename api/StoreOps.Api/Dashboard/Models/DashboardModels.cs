namespace StoreOps.Api.Dashboard.Models;

// A number for the chosen period and for the same length of time just before it, so the page can
// show the change. The page works out the percentage (and what to say when the previous one is 0).
public sealed record Comparison(int Value, int Previous);

// Revenue is the item subtotal of orders that weren't cancelled or refunded; Orders counts those same
// orders, so AverageOrderCents is Revenue / Orders
public sealed record DashboardKpis(
    Comparison RevenueCents,
    Comparison Orders,
    Comparison AverageOrderCents,
    Comparison NewCustomers);

// PreviousRevenueCents is the day's counterpart in the period before
public sealed record DailyRevenue(DateOnly Date, int RevenueCents, int Orders, int PreviousRevenueCents);

public sealed record TopProduct(int ProductId, string Name, string ImageUrl, bool IsCutOut, int Quantity, int RevenueCents);

// Days are the store's days (Store settings' time zone), from First to Last, today included
public sealed record DashboardResponse(
    DateOnly First,
    DateOnly Last,
    string TimeZoneId,
    DashboardKpis Kpis,
    IReadOnlyList<DailyRevenue> RevenueByDay,
    IReadOnlyList<TopProduct> TopProducts);
