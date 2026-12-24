namespace StoreOps.Api.Domain;

public class Category : ICreatedAt
{
    public int Id { get; set; }
    public required string Name { get; set; }

    // The one line under the name
    public string? Line { get; set; }
    public required string ImageKey { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];

    public List<Product> Products { get; set; } = [];
    public List<CategoryFact> Facts { get; set; } = [];
}

// A fact this category asks of its products, such as Material, and a filter in the store
public class CategoryFact
{
    public int CategoryId { get; set; }
    public required string Name { get; set; }
    public int Position { get; set; }
}
