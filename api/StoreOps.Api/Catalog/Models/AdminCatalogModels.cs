using System.ComponentModel.DataAnnotations;

namespace StoreOps.Api.Catalog.Models;

public record CategoryRequest
{
    [Required, StringLength(50)]
    public string Name { get; init; } = "";

    [StringLength(120)]
    public string? Line { get; init; }

    // From POST /api/admin/images
    [Required, StringLength(300)]
    public string ImageKey { get; init; } = "";

    // Names of the facts asked of this category's products, such as Material. In the store they're filters, in
    // this order.
    [Required, MaxLength(8, ErrorMessage = "A department can ask for up to 8 facts.")]
    public List<string> Facts { get; init; } = [];
}

public sealed record UpdateCategoryRequest : CategoryRequest
{
    // The rowVersion the edit started from
    [Required, MinLength(8), MaxLength(8)]
    public byte[] RowVersion { get; init; } = [];
}

// ProductCount counts products in the store; CanDelete is false while any product, even an archived
// one, still uses the category.
public sealed record AdminCategoryResponse(
    int Id, string Name, string? Line, string ImageKey, string ImageUrl, IReadOnlyList<string> Facts, int ProductCount, bool CanDelete,
    byte[] RowVersion);
