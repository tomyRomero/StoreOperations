using StoreOps.Api.Catalog.Models;
using StoreOps.Api.Common;

namespace StoreOps.Api.Catalog.Services;

// Whether a product's options, variants, prices, photos and facts fit together, told at the field to fix. Names are
// compared as the database does, whatever their case.
internal static class VariantRules
{
    public static bool Same(string? a, string? b) => string.Equals(a?.Trim(), b?.Trim(), StringComparison.OrdinalIgnoreCase);

    public static ApiError? Check(ProductRequest request)
    {
        if (RepeatIn(request.Facts.Select(f => f.Name)) is >= 0 and var fact)
            return CatalogErrors.ListedTwice($"facts[{fact}].name");
        if (RepeatIn(request.Options.Select(o => o.Name)) is >= 0 and var option)
            return CatalogErrors.ListedTwice($"options[{option}].name");
        for (var i = 0; i < request.Options.Count; i++)
        {
            if (RepeatIn(request.Options[i].Values.Select(v => v.Name)) is >= 0 and var value)
                return CatalogErrors.ListedTwice($"options[{i}].values[{value}].name");
        }

        var incomplete = request.Variants.FindIndex(v => v.Values.Count != request.Options.Count
            || !request.Options.Zip(v.Values).All(pair => pair.First.Values.Exists(x => Same(x.Name, pair.Second))));
        if (incomplete >= 0)
            return CatalogErrors.CombinationIncomplete($"variants[{incomplete}].values");
        if (RepeatIn(request.Variants.Select(v => string.Join(", ", v.Values.Select(x => x.Trim())))) is >= 0 and var twice)
            return CatalogErrors.CombinationTwice($"variants[{twice}].values");
        var dearer = request.Variants.FindIndex(v => v.PriceCents >= v.CompareAtPriceCents);
        if (dearer >= 0)
            return CatalogErrors.DealNotCheaper(request.Variants[dearer].CompareAtPriceCents!.Value, $"variants[{dearer}].priceCents");

        for (var i = 0; i < request.Options.Count; i++)
        {
            var unused = request.Options[i].Values.FindIndex(x => !request.Variants.Exists(v => Same(v.Values[i], x.Name)));
            if (unused >= 0)
                return CatalogErrors.ValueUnused(request.Options[i].Values[unused].Name.Trim(), $"options[{i}].values[{unused}].name");
        }

        var elsewhere = request.Variants.FindIndex(v => !string.IsNullOrWhiteSpace(v.ImageKey)
            && !request.Photos.Exists(f => f.ImageKey == v.ImageKey.Trim()));
        if (elsewhere >= 0)
            return CatalogErrors.PhotoNotListed($"variants[{elsewhere}].imageKey");

        return null;
    }

    // Where a name comes back a second time, or -1
    public static int RepeatIn(IEnumerable<string?> names)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        return names.ToList().FindIndex(name => name is not null && !seen.Add(name.Trim()));
    }
}
