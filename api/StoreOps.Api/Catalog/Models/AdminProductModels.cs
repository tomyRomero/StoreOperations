using System.ComponentModel.DataAnnotations;

namespace StoreOps.Api.Catalog.Models;

public enum ProductStatus
{
    Active,
    Archived,
    All,
}

// A product's stock by its variants, against the low-stock threshold in Store settings: in_stock has all of them
// above it, sold_out has none of any left, and low is between the two. Restock is low and sold_out together.
public enum StockLevel
{
    InStock,
    Low,
    SoldOut,
    Restock,
}

// A column and its direction: price is cheapest first, price_desc priciest first. A product's price is its
// cheapest variant's, its stock is all of them together, and sold is its units in the last 30 days.
public enum AdminProductSort
{
    Name,
    NameDesc,
    Price,
    PriceDesc,
    Stock,
    StockDesc,
    Sold,
    SoldDesc,
}

public sealed record AdminProductFilter(string? Search, int? CategoryId, StockLevel? Stock, bool OnDeal);

public sealed record AdminProductQuery(AdminProductFilter Filter, ProductStatus Status, AdminProductSort Sort, int Page, int PageSize);

public sealed record OptionValueRequest
{
    [Required, StringLength(40)]
    public string Name { get; init; } = "";

    [StringLength(7), RegularExpression("^#[0-9A-Fa-f]{6}$", ErrorMessage = "Use a color such as #5B3FD9.")]
    public string? Swatch { get; init; }
}

public sealed record OptionRequest
{
    // The store's filters write an option as "Color:Oat", so its name can't hold a colon. Nor can a fact's.
    [Required, StringLength(40), RegularExpression("^[^:]*$", ErrorMessage = "Use a name without a colon.")]
    public string Name { get; init; } = "";

    [Required, MinLength(1, ErrorMessage = "Add at least one value.")]
    [MaxLength(100, ErrorMessage = "An option can have up to 100 values.")]
    public List<OptionValueRequest> Values { get; init; } = [];
}

public sealed record VariantRequest
{
    // The variant this was when the edit started. Null adds one.
    [Range(1, int.MaxValue)]
    public int? Id { get; init; }

    // One value name for each of the product's options, in their order. Empty when it has none.
    [Required]
    public List<string> Values { get; init; } = [];

    [StringLength(40)]
    public string? Code { get; init; }

    // What the customer pays, in cents. During a deal this is the deal price.
    [Range(1, 10_000_000)]
    public required int PriceCents { get; init; }

    // During a deal, the regular price, which must be higher. Null when there's no deal on it.
    [Range(1, 10_000_000)]
    public int? CompareAtPriceCents { get; init; }

    [Range(0, 100_000)]
    public required int Stock { get; init; }

    // One of the product's photos. Null shows the first.
    [StringLength(300)]
    public string? ImageKey { get; init; }

    // The rowVersion the edit started from. Null for a new variant.
    [MinLength(8), MaxLength(8)]
    public byte[]? RowVersion { get; init; }
}

public sealed record PhotoRequest
{
    // From POST /api/admin/images
    [Required, StringLength(300)]
    public string ImageKey { get; init; } = "";

    [StringLength(200)]
    public string? AltText { get; init; }

    // The color of the light the product stands in
    [StringLength(7), RegularExpression("^#[0-9A-Fa-f]{6}$", ErrorMessage = "Use a color such as #5B3FD9.")]
    public string? Light { get; init; }

    // A cut-out stands in its light; a photograph fills its frame
    public bool IsCutOut { get; init; }
}

public sealed record FactRequest
{
    [Required, StringLength(40), RegularExpression("^[^:]*$", ErrorMessage = "Use a name without a colon.")]
    public string Name { get; init; } = "";

    [Required, StringLength(80)]
    public string Value { get; init; } = "";
}

// The whole product. Lists are in the order they're shown.
public record ProductRequest
{
    [Required, StringLength(120)]
    public string Name { get; init; } = "";

    [StringLength(120)]
    public string? Summary { get; init; }

    [Required, StringLength(2000)]
    public string Description { get; init; } = "";

    [Range(1, int.MaxValue)]
    public required int CategoryId { get; init; }

    // Shown with the price for as long as one of the variants is on a deal
    [StringLength(200)]
    public string? DealDescription { get; init; }

    [Required, MaxLength(3, ErrorMessage = "A product can have up to 3 options.")]
    public List<OptionRequest> Options { get; init; } = [];

    // One for each combination that's sold, or exactly one for a product without options
    [Required, MinLength(1, ErrorMessage = "A product needs at least one variant.")]
    [MaxLength(100, ErrorMessage = "A product can have up to 100 variants.")]
    public List<VariantRequest> Variants { get; init; } = [];

    // The first is the one on the product's card
    [Required, MinLength(1, ErrorMessage = "Add at least one photo.")]
    [MaxLength(10, ErrorMessage = "A product can have up to 10 photos.")]
    public List<PhotoRequest> Photos { get; init; } = [];

    [Required, MaxLength(20, ErrorMessage = "A product can have up to 20 facts.")]
    public List<FactRequest> Facts { get; init; } = [];
}

public sealed record UpdateProductRequest : ProductRequest
{
    // The rowVersion the edit started from. If the product or one of its variants has changed since (another
    // admin, or an order taking stock), the edit is refused instead of overwriting that change.
    [Required, MinLength(8), MaxLength(8)]
    public byte[] RowVersion { get; init; } = [];
}

// A row of the products table: PriceCents to MaxPriceCents is its variants' range, CompareAtPriceCents the
// cheapest one's regular price during a deal, OnDeal whether any of them has one, and Stock all of them together.
// LowVariantCount is how many are at or under the low-stock threshold, the sold out ones included. SoldIn30Days
// counts units, without the orders that were cancelled or refunded.
public sealed record AdminProductSummaryResponse(
    int Id,
    string Name,
    int CategoryId,
    string CategoryName,
    int PriceCents,
    int MaxPriceCents,
    int? CompareAtPriceCents,
    bool OnDeal,
    int Stock,
    int VariantCount,
    int LowVariantCount,
    int SoldOutVariantCount,
    int SoldIn30Days,
    string ImageUrl,
    bool IsCutOut,
    DateTime? ArchivedAtUtc);

// How many products fit the same search and filters. Low and SoldOut are of the active ones.
public sealed record ProductCountsResponse(int Active, int Archived, int Low, int SoldOut);

public sealed record AdminVariantResponse(
    int Id,
    IReadOnlyList<string> Values,
    string? Code,
    int PriceCents,
    int? CompareAtPriceCents,
    int Stock,
    string? ImageKey,
    byte[] RowVersion);

public sealed record AdminPhotoResponse(string ImageKey, string ImageUrl, string? AltText, string? Light, bool IsCutOut);

public sealed record AdminProductResponse(
    int Id,
    string Name,
    string? Summary,
    string Description,
    int CategoryId,
    string CategoryName,
    string? DealDescription,
    IReadOnlyList<ProductOptionResponse> Options,
    IReadOnlyList<AdminVariantResponse> Variants,
    IReadOnlyList<AdminPhotoResponse> Photos,
    IReadOnlyList<ProductFactResponse> Facts,
    int SoldIn30Days,
    DateTime? ArchivedAtUtc,
    byte[] RowVersion);

public enum ProductBulkAction
{
    Archive,
    EndDeal,
    Move,
}

// A product table's bulk bar: archive, end deals, or move to another category
public sealed record ProductBulkRequest
{
    [Required, MinLength(1), MaxLength(100)]
    public int[] Ids { get; init; } = [];

    public required ProductBulkAction Action { get; init; }

    // Where Move puts them
    public int? CategoryId { get; init; }
}
