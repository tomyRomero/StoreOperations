using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StoreOps.Api.Demo;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Demo;

// The store with Demo:Enabled on, and what stays out of it when it's off
public class DemoModeTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    // Sends every request that could change something, to every route the app really has. One that isn't refused has to
    // be on this list on purpose.
    [Fact]
    public async Task Every_write_is_refused_but_these()
    {
        await using var demo = Demo();
        await api.SeedDemoStoreAsync();
        var admin = await SignInAsync(demo, "admin");

        List<string> open = [];
        foreach (var route in RoutesOf(demo))
        {
            var path = route.RoutePattern.RawText!.TrimStart('/');
            foreach (var method in route.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? ["POST"])
                if (method != "GET" && !await IsRefusedAsync(admin, method, path))
                    open.Add($"{method} {path}");
        }

        string[] meantToBeOpen =
        [
            "POST api/demo/admin",
            "POST api/demo/customer",
            "POST api/auth/logout",
            "POST api/cart/items",
            "PUT api/cart/items/{variantId:int}",
            "DELETE api/cart/items/{variantId:int}",
            "POST api/cart/merge",
            "POST api/cart/preview",
            "POST api/checkout",
            "POST api/checkout/guest",
            "POST api/stripe/webhook",
        ];
        Assert.Equal(meantToBeOpen.Order(StringComparer.Ordinal), open.Order(StringComparer.Ordinal));
        Assert.True(await IsRefusedAsync(admin, "POST", "api/does-not-exist"));
    }

    [Fact]
    public async Task One_click_signs_in_as_the_sample_admin_or_customer()
    {
        await using var demo = Demo();
        await api.SeedDemoStoreAsync();

        var admin = await SignInAsync(demo, "admin");
        var customer = await SignInAsync(demo, "customer");

        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/admin/orders", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await customer.GetAsync("/api/account/orders", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.GetAsync("/api/admin/orders", Ct)).StatusCode);
    }

    [Fact]
    public async Task A_guest_buys_as_the_made_up_shopper_whatever_was_sent()
    {
        await using var demo = Demo();
        var visitor = demo.CreateClient();
        var variantId = await api.AddVariantAsync();

        var answer = await visitor.PostAsJsonAsync("/api/checkout/guest", Shopping.GuestCheckout("real.person@example.test", variantId), Ct);
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        var secret = (await answer.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("clientSecret").GetString()!;
        var intent = api.Payments.Pay(secret.Split("_secret_")[0]);
        await StripeEvents.SendAsync(visitor, StripeEvents.PaymentSucceeded(intent));

        await using var db = api.CreateContext();
        var checkout = await db.Checkouts.SingleAsync(c => c.StripePaymentIntentId == intent.Id, Ct);
        var order = await db.Orders.SingleAsync(o => o.StripePaymentIntentId == intent.Id, Ct);
        Assert.Equal((DemoMode.ShopperEmail, DemoMode.ShopperAddress), (checkout.Email, checkout.ShipTo));
        Assert.Equal((DemoMode.ShopperEmail, DemoMode.ShopperAddress), (order.Email, order.ShipTo));
        Assert.False(await db.EmailOutbox.AnyAsync(m => m.ToAddress.Contains("real.person"), Ct));
    }

    [Fact]
    public async Task A_normal_store_has_none_of_it()
    {
        var customer = await api.CreateCustomerClientAsync();

        Assert.DoesNotContain(RoutesOf(api.Factory), route => route.RoutePattern.RawText!.Contains("demo", StringComparison.OrdinalIgnoreCase));
        Assert.Equal(HttpStatusCode.NotFound, (await customer.PostAsync("/api/demo/admin", null, Ct)).StatusCode);
        var store = await customer.GetFromJsonAsync<JsonElement>("/api/store", Ct);
        Assert.Equal(JsonValueKind.Null, store.GetProperty("demo").ValueKind);
    }

    // The same API and database with the setting on
    private WebApplicationFactory<Program> Demo() =>
        api.Factory.WithWebHostBuilder(builder => builder.UseSetting("Demo:Enabled", "true"));

    private static async Task<HttpClient> SignInAsync(WebApplicationFactory<Program> demo, string account)
    {
        var client = demo.CreateClient();
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsync($"/api/demo/{account}", null, Ct)).StatusCode);
        return client;
    }

    private static IEnumerable<RouteEndpoint> RoutesOf(WebApplicationFactory<Program> factory) =>
        factory.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>();

    private static async Task<bool> IsRefusedAsync(HttpClient client, string method, string route)
    {
        var path = string.Join('/', route.Split('/').Select(part => part.StartsWith('{') ? "1" : part));
        var answer = await client.SendAsync(new HttpRequestMessage(new HttpMethod(method), $"/{path}"), Ct);
        return answer.StatusCode == HttpStatusCode.Forbidden && (await answer.Content.ReadAsStringAsync(Ct)).Contains("\"DEMO\"");
    }
}
