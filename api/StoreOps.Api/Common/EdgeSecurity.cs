using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

namespace StoreOps.Api.Common;

public static class RateLimitPolicies
{
    // Sign-up, sign-in, password changes and opening the demo's accounts
    public const string Credentials = "Credentials";

    // Public forms that send email: the newsletter sign-up, the contact form and finding an order
    public const string PublicForms = "PublicForms";

    // Every start of a checkout asks Stripe for a tax calculation and a payment
    public const string Checkout = "Checkout";
}

// How many requests one address may make per window, set per policy under RateLimits:<policy name>
public sealed class RateLimitOptions
{
    public int PermitLimit { get; set; }
    public TimeSpan Window { get; set; }
}

// What happens around every endpoint: find the caller's real address, slow down anyone hammering the
// credential endpoints or the public forms from it, and tell the browser how to treat the answer.
public static class EdgeSecurityExtensions
{
    public static IServiceCollection AddEdgeSecurity(this IServiceCollection services, IConfiguration configuration)
    {
        // Next passes X-Forwarded-For on as the visitor sent it, so it's believed only from the network a deployment
        // names. There a proxy in front of Next writes the address that counts, the last one.
        services.Configure<ForwardedHeadersOptions>(options =>
        {
            var networks = configuration.GetSection("ForwardedHeaders:KnownNetworks").Get<string[]>() ?? [];
            // With no known network at all, the middleware would believe the header from anyone
            if (networks.Length == 0)
                return;

            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            // Without the framework's own trust in this machine
            options.KnownProxies.Clear();
            options.KnownIPNetworks.Clear();
            foreach (var network in networks)
                options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(network));
        });

        AddLimits(services, configuration, RateLimitPolicies.Credentials, permitLimit: 10, TimeSpan.FromMinutes(1));
        AddLimits(services, configuration, RateLimitPolicies.PublicForms, permitLimit: 5, TimeSpan.FromMinutes(10));
        AddLimits(services, configuration, RateLimitPolicies.Checkout, permitLimit: 40, TimeSpan.FromMinutes(10));

        services.AddRateLimiter(options =>
        {
            // One limit per client address, so one abusive client can't use it up for everyone else.
            // Sign-in attacks spread over many addresses are caught by the per-account lockout (LoginThrottle).
            options.AddPolicy(RateLimitPolicies.Credentials, context => PerAddress(context, RateLimitPolicies.Credentials));
            options.AddPolicy(RateLimitPolicies.PublicForms, context => PerAddress(context, RateLimitPolicies.PublicForms));
            options.AddPolicy(RateLimitPolicies.Checkout, context => PerAddress(context, RateLimitPolicies.Checkout));

            options.OnRejected = async (rejected, _) =>
            {
                if (rejected.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                    rejected.HttpContext.Response.Headers.RetryAfter =
                        Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);

                await ApiProblems.WriteAsync(rejected.HttpContext, StatusCodes.Status429TooManyRequests,
                    ErrorCodes.RateLimited, "Too many attempts. Please wait a moment and try again.");
            };
        });

        return services;
    }

    // The Next server passes the API's answers on without its own headers. The policy is for an answer opened by
    // itself, such as an image.
    public static IApplicationBuilder UseAnswerHeaders(this IApplicationBuilder app) =>
        app.Use((context, next) =>
        {
            // As the answer leaves, because the exception handler clears what was set before it
            context.Response.OnStarting(() =>
            {
                context.Response.Headers.XContentTypeOptions = "nosniff";
                context.Response.Headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
                return Task.CompletedTask;
            });
            return next(context);
        });

    // The policy's defaults, overridden by whatever RateLimits:<policy> sets
    private static void AddLimits(
        IServiceCollection services, IConfiguration configuration, string policy, int permitLimit, TimeSpan window) =>
        services.AddOptions<RateLimitOptions>(policy)
            .Configure(limits => (limits.PermitLimit, limits.Window) = (permitLimit, window))
            .Bind(configuration.GetSection($"RateLimits:{policy}"));

    private static RateLimitPartition<string> PerAddress(HttpContext context, string policy)
    {
        var limits = context.RequestServices.GetRequiredService<IOptionsMonitor<RateLimitOptions>>().Get(policy);
        return RateLimitPartition.GetFixedWindowLimiter(
            Visitor(context.Connection.RemoteIpAddress),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = limits.PermitLimit, Window = limits.Window });
    }

    // An IPv6 visitor can use any address in their /64 network, so the network is what's counted
    private static string Visitor(IPAddress? address) =>
        address is { AddressFamily: AddressFamily.InterNetworkV6, IsIPv4MappedToIPv6: false }
            ? Convert.ToHexString(address.GetAddressBytes(), 0, 8)
            : address?.ToString() ?? "unknown";
}
