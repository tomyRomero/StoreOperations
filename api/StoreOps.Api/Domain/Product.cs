namespace StoreOps.Api.Domain;

public class Product : ICreatedAt, IUpdatedAt
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    public required string Name { get; set; }

    // The one line under the name
    public string? Summary { get; set; }
    public required string Description { get; set; }

    // Set only while at least one variant is on a deal
    public string? DealDescription { get; set; }

    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }

    // Products are archived, never deleted, so past orders keep their links. Null means active.
    public DateTime? ArchivedAtUtc { get; set; }

    public byte[] RowVersion { get; set; } = [];

    // At least one, always: a product without options has exactly one
    public List<ProductVariant> Variants { get; set; } = [];
    public List<ProductOption> Options { get; set; } = [];

    // The first is the one on the product's card
    public List<ProductPhoto> Photos { get; set; } = [];
    public List<ProductFact> Facts { get; set; } = [];
}

// What a customer actually buys: one combination of the product's options, with its own price and stock
public class ProductVariant
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;

    // Its values joined, "Oat, M". Empty for a product without options.
    public string Name { get; set; } = "";

    // The store's own code for it (its SKU)
    public string? Code { get; set; }

    // What the customer pays now, in cents
    public int PriceCents { get; set; }

    // The struck-through "was" price. Null means the variant is not on a deal.
    public int? CompareAtPriceCents { get; set; }

    public int Stock { get; set; }

    // Null shows the product's first photo
    public string? ImageKey { get; set; }
    public int Position { get; set; }

    // A variant that leaves its product is archived, never deleted: it keeps its name for past orders and
    // gives up its values
    public DateTime? ArchivedAtUtc { get; set; }

    public byte[] RowVersion { get; set; } = [];

    public List<ProductVariantValue> Values { get; set; } = [];

    // The product's photo behind a line's picture. Null once it was taken off the product, which an order outlives.
    public ProductPhoto? PhotoOf(string imageKey) => Product.Photos.Find(f => f.ImageKey == imageKey);
}

// Something the customer chooses, such as Size
public class ProductOption
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public required string Name { get; set; }
    public int Position { get; set; }

    public List<ProductOptionValue> Values { get; set; } = [];
}

public class ProductOptionValue
{
    public int Id { get; set; }
    public int OptionId { get; set; }
    public required string Name { get; set; }

    // A color to show beside the name, "#RRGGBB"
    public string? Swatch { get; set; }
    public int Position { get; set; }
}

// A variant's value for one of its product's options
public class ProductVariantValue
{
    public int VariantId { get; set; }
    public int OptionId { get; set; }
    public int ValueId { get; set; }
    public ProductOptionValue Value { get; set; } = null!;
}

public class ProductPhoto
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public required string ImageKey { get; set; }
    public string? AltText { get; set; }

    // The color of the light the product stands in, "#RRGGBB"
    public string? Light { get; set; }

    // A cut-out stands in its light; a photograph fills its frame
    public bool IsCutOut { get; set; }
    public int Position { get; set; }
}

// A line of the product's details, such as "Material: Merino wool"
public class ProductFact
{
    public int ProductId { get; set; }
    public required string Name { get; set; }
    public required string Value { get; set; }
    public int Position { get; set; }
}
