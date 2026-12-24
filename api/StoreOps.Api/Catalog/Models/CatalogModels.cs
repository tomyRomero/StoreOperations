using System.ComponentModel.DataAnnotations;

namespace StoreOps.Api.Catalog.Models;

// One word each, so the query string value and the published contract are always the same
public enum ProductSort
{
    Newest,
    Oldest,
    Cheapest,
    Priciest,
}

// For filters that are each a name and a value, such as "Color:Oat". The value starts after the first colon.
[AttributeUsage(AttributeTargets.Parameter)]
public sealed class NameAndValueAttribute() : ValidationAttribute("Use a name and a value, such as Color:Oat.")
{
    public override bool IsValid(object? value) => value is not string[] filters || filters.All(f => f?.IndexOf(':') > 0);
}

// What the storefront asked for. The controller binds and validates each value from the query string.
public sealed record ProductQuery(
    IReadOnlyList<int> CategoryIds,
    IReadOnlyList<string> Options,
    IReadOnlyList<string> Facts,
    string? Search,
    bool OnDeal,
    bool InStock,
    int? MinPriceCents,
    int? MaxPriceCents,
    ProductSort Sort,
    int Page,
    int PageSize);

// ProductCount counts its products in the store, and FromPriceCents is the lowest price among them, null when
// it has none
public sealed record CategoryResponse(int Id, string Name, string? Line, string ImageUrl, int ProductCount, int? FromPriceCents);

// Swatch is a color to show beside the name, "#RRGGBB"
public sealed record ProductOptionValueResponse(string Name, string? Swatch);

public sealed record ProductOptionResponse(string Name, IReadOnlyList<ProductOptionValueResponse> Values);

// A product on a card. Money is in cents. PriceCents is its cheapest variant's price and MaxPriceCents its
// dearest's; CompareAtPriceCents is the struck-through "was" price of the cheapest, set only while that one
// is on a deal, and OnDeal says whether any of them is. Stock is all its variants together. Light and IsCutOut
// are the first photo's. VariantId is set when there is only one, so a card can add it to the bag without asking
// which.
public sealed record ProductResponse(
    int Id,
    string Name,
    string? Summary,
    string Description,
    int PriceCents,
    int MaxPriceCents,
    int? CompareAtPriceCents,
    bool OnDeal,
    string? DealDescription,
    int Stock,
    int CategoryId,
    string CategoryName,
    string ImageUrl,
    string? Light,
    bool IsCutOut,
    IReadOnlyList<ProductOptionResponse> Options,
    int? VariantId);

// Values has one name for each of the product's options, in their order. A null ImageUrl shows the first photo.
public sealed record ProductVariantResponse(
    int Id,
    IReadOnlyList<string> Values,
    int PriceCents,
    int? CompareAtPriceCents,
    int Stock,
    string? ImageUrl);

// Light is the color of the light the product stands in, "#RRGGBB". A cut-out stands in its light; a photograph
// fills its frame.
public sealed record ProductPhotoResponse(string ImageUrl, string? AltText, string? Light, bool IsCutOut);

public sealed record ProductFactResponse(string Name, string Value);

// A product on its own page: the card's answer, with everything there is to pick, see and read
public sealed record ProductDetailResponse(
    int Id,
    string Name,
    string? Summary,
    string Description,
    int PriceCents,
    int MaxPriceCents,
    int? CompareAtPriceCents,
    bool OnDeal,
    string? DealDescription,
    int Stock,
    int CategoryId,
    string CategoryName,
    string ImageUrl,
    string? Light,
    bool IsCutOut,
    IReadOnlyList<ProductOptionResponse> Options,
    int? VariantId,
    IReadOnlyList<ProductVariantResponse> Variants,
    IReadOnlyList<ProductPhotoResponse> Photos,
    IReadOnlyList<ProductFactResponse> Facts);

// What a list of products can be narrowed down to. Each count is the number of products with that value.
public sealed record ProductFiltersResponse(
    IReadOnlyList<OptionFilterResponse> Options, IReadOnlyList<FactFilterResponse> Facts, IReadOnlyList<PriceFilterResponse> Prices);

public sealed record OptionFilterResponse(string Name, IReadOnlyList<OptionFilterValueResponse> Values);

public sealed record OptionFilterValueResponse(string Name, string? Swatch, int Count);

public sealed record FactFilterResponse(string Name, IReadOnlyList<FactFilterValueResponse> Values);

public sealed record FactFilterValueResponse(string Name, int Count);

// What comes at MaxCents or less, the same as asking for the products with that as their maxPriceCents
public sealed record PriceFilterResponse(int MaxCents, int Count);
