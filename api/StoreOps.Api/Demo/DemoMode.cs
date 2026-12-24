using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using StoreOps.Api.Common;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Demo;

// The store as a public demo: anyone opens its console without a password, and nothing a visitor types is kept.
// Off unless Demo:Enabled is true.
public sealed record DemoMode(bool IsOn)
{
    // Who buys as a guest, whatever the browser sends. Illinois taxes what the sample store sells.
    public const string ShopperEmail = "sam.sample@example.com";
    public static readonly PostalAddress ShopperAddress = new("Sam Sample", "123 Example Street", null, "Chicago", "IL", "60601", "US");

    // The only requests that may change anything. Every other one is refused, a new endpoint's too.
    private static readonly HashSet<string> OpenWrites =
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

    public static DemoMode From(IConfiguration configuration) => new(configuration.GetValue<bool>("Demo:Enabled"));

    // Anyone is an admin of the demo, and its database is emptied every night: neither may happen to a real store.
    // Says what is wrong, or nothing.
    public string? WrongDatabase(string? connectionString)
    {
        var database = new SqlConnectionStringBuilder(connectionString).InitialCatalog;
        if (IsOn)
            return database == DemoReset.DatabaseName ? null : $"Demo:Enabled is true, but the database '{database}' is not {DemoReset.DatabaseName}.";

        // SQL Server finds a database whatever the case of its name
        return database.Equals(DemoReset.DatabaseName, StringComparison.OrdinalIgnoreCase)
            ? $"Demo:Enabled is not true, but the database is the demo's, {DemoReset.DatabaseName}."
            : null;
    }

    public static Task RefuseWrites(HttpContext context, RequestDelegate next)
    {
        var method = context.Request.Method;
        var route = (context.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText?.TrimStart('/');
        return HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || OpenWrites.Contains($"{method} {route}")
            ? next(context)
            : ApiProblems.WriteAsync(context, StatusCodes.Status403Forbidden, ErrorCodes.Demo,
                "This is a demo, so nothing is saved or sent.");
    }

    // One click signs in as the sample admin or the sample customer
    public static void MapAccounts(IEndpointRouteBuilder app)
    {
        app.MapPost("/api/demo/admin", SignInAs(DevSeeder.AdminEmail)).AllowAnonymous().RequireRateLimiting(RateLimitPolicies.Credentials);
        app.MapPost("/api/demo/customer", SignInAs(DevSeeder.CustomerEmail)).AllowAnonymous().RequireRateLimiting(RateLimitPolicies.Credentials);

        static Delegate SignInAs(string email) =>
            async (UserManager<ApplicationUser> users, SignInManager<ApplicationUser> signIn) =>
            {
                var user = await users.FindByEmailAsync(email)
                    ?? throw new InvalidOperationException($"The demo has no {email}. Run {DemoReset.Command} first.");
                await signIn.SignInAsync(user, isPersistent: true);
                return Results.NoContent();
            };
    }
}
