using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Account;

// The demo store's customer has ordered several times, and the last order is on its way
public class OrderHistoryTests(ApiFixture api) : IClassFixture<ApiFixture>, IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.SeedDemoStoreAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Customers_see_their_orders_newest_first()
    {
        var placed = await PlacedAsync();
        var customer = await api.SignInAsync(DevSeeder.CustomerEmail, DevSeeder.DemoPassword);

        var page = await customer.GetFromJsonAsync<JsonElement>("/api/account/orders", Ct);

        var orders = page.GetProperty("items").EnumerateArray().ToList();
        Assert.Equal(placed.Select(o => o.OrderNumber), orders.Select(o => o.GetProperty("orderNumber").GetString()));
        Assert.Equal("shipped", orders[0].GetProperty("status").GetString());
        Assert.Equal(placed[0].Lines.Sum(l => l.Quantity), orders[0].GetProperty("itemCount").GetInt32());
        Assert.Equal(placed[0].TotalCents, orders[0].GetProperty("totalCents").GetInt32());
        // The picture of its first line, in the light that picture stands in
        var first = placed[0].Lines.MinBy(l => l.VariantId)!;
        Assert.Equal($"/api/images/{first.ImageKey}", orders[0].GetProperty("imageUrl").GetString());
        Assert.Equal(first.Variant.Product.Photos.Single(p => p.ImageKey == first.ImageKey).Light, orders[0].GetProperty("light").GetString());
        Assert.True(orders[0].GetProperty("isCutOut").GetBoolean());
    }

    [Fact]
    public async Task An_order_shows_what_was_bought_where_it_went_and_how_to_track_it()
    {
        var placed = (await PlacedAsync()).First(o => o.Carrier == Carrier.Ups && o.Status == OrderStatus.Delivered);
        var customer = await api.SignInAsync(DevSeeder.CustomerEmail, DevSeeder.DemoPassword);

        var order = await customer.GetFromJsonAsync<JsonElement>($"/api/account/orders/{placed.OrderNumber}", Ct);

        Assert.Equal("delivered", order.GetProperty("status").GetString());
        Assert.Equal(placed.Lines.Select(l => l.ProductName).Order(),
            order.GetProperty("lines").EnumerateArray().Select(l => l.GetProperty("name").GetString()).Order());
        Assert.Equal(["pending", "shipped", "delivered"],
            order.GetProperty("timeline").EnumerateArray().Select(s => s.GetProperty("status").GetString()));
        Assert.Equal("ups", order.GetProperty("carrier").GetString());
        Assert.Equal($"https://www.ups.com/track?tracknum={placed.TrackingNumber}", order.GetProperty("trackingUrl").GetString());
        Assert.Equal("June Albright", order.GetProperty("shipTo").GetProperty("recipientName").GetString());
        Assert.Equal(
            order.GetProperty("subtotalCents").GetInt32() + order.GetProperty("shippingCents").GetInt32() + order.GetProperty("taxCents").GetInt32(),
            order.GetProperty("totalCents").GetInt32());
    }

    [Fact]
    public async Task Another_customers_order_does_not_exist_for_you()
    {
        var orderNumber = (await PlacedAsync())[0].OrderNumber;
        var stranger = await api.CreateCustomerClientAsync();

        var list = await stranger.GetFromJsonAsync<JsonElement>("/api/account/orders", Ct);

        Assert.Equal(0, list.GetProperty("totalCount").GetInt32());
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/account/orders/{orderNumber}", Ct)).StatusCode);
    }

    // The demo customer's orders as they are stored, newest first
    private async Task<List<Order>> PlacedAsync()
    {
        await using var db = api.CreateContext();
        return await db.Orders
            .Where(o => o.Email == DevSeeder.CustomerEmail)
            .OrderByDescending(o => o.PlacedAtUtc)
            .Include(o => o.Lines).ThenInclude(l => l.Variant.Product.Photos)
            .ToListAsync(Ct);
    }
}
