using StoreOps.Api.Demo;

namespace StoreOps.Api.Common;

// Settings the store fails quietly without: links in emails go to localhost, emails are never sent, every
// visitor shares one rate limit. In production the API stops at start instead and names what's missing. So does a
// demo on a real store's database, and a real store on the demo's.
public static class ProductionSettings
{
    private static readonly string[] Required =
    [
        "ConnectionStrings:Database",
        "Storage:Bucket",
        "Site:PublicUrl",
        "Email:Host",
        "Email:FromAddress",
        "ForwardedHeaders:KnownNetworks",
    ];

    public static void Check(IConfiguration configuration, DemoMode demo)
    {
        var missing = Required
            // The demo sends no email
            .Where(name => !(demo.IsOn && name.StartsWith("Email:", StringComparison.Ordinal)))
            .Where(name => !IsSet(configuration.GetSection(name)))
            .ToList();
        if (missing.Count > 0)
            throw new InvalidOperationException(
                $"The API can't start in production without {string.Join(", ", missing)}. The README says what each one is.");

        if (demo.WrongDatabase(configuration.GetConnectionString("Database")) is { } wrong)
            throw new InvalidOperationException($"The API can't start: {wrong}");
    }

    // A list's values are one level down (ForwardedHeaders:KnownNetworks:0)
    private static bool IsSet(IConfigurationSection setting) =>
        !string.IsNullOrWhiteSpace(setting.Value) || setting.GetChildren().Any(IsSet);
}
