using StoreOps.Api.Domain;

namespace StoreOps.Api.Data;

public static class OrderQueries
{
    // What the console counts as sold: every order that wasn't cancelled or refunded
    public static IQueryable<Order> ThatWentAhead(this IQueryable<Order> orders) =>
        orders.Where(o => o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.Refunded);
}
