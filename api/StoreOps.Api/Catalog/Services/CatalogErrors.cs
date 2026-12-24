using StoreOps.Api.Common;
using StoreOps.Api.Data.Configurations;

namespace StoreOps.Api.Catalog.Services;

public static class CatalogErrors
{
    public static readonly ApiError CategoryExists = new(StatusCodes.Status409Conflict, "CATEGORY_EXISTS",
        "A department with that name already exists.");

    public static readonly ApiError CategoryInUse = new(StatusCodes.Status409Conflict, "CATEGORY_IN_USE",
        "This department still has products, including archived ones, so it can't be deleted. Rename it instead.");

    public static readonly ApiError ImageNotUploaded = new(StatusCodes.Status400BadRequest, "IMAGE_NOT_UPLOADED",
        "Upload the image first.", Field: "imageKey");

    public static readonly ApiError ProductExists = new(StatusCodes.Status409Conflict, "PRODUCT_EXISTS",
        "A product in the store already has that name.");

    public static readonly ApiError ProductArchived = new(StatusCodes.Status409Conflict, "PRODUCT_ARCHIVED",
        "This product is archived. Restore it before changing it.");

    public static readonly ApiError EditConflict = new(StatusCodes.Status409Conflict, "EDIT_CONFLICT",
        "This changed after you opened it. Reload to see the latest version, then make your change again.");

    public static readonly ApiError UnknownCategory = new(StatusCodes.Status400BadRequest, "UNKNOWN_CATEGORY",
        "Choose a department that exists.", Field: "categoryId");

    public static ApiError NotAFactName(string field) => new(StatusCodes.Status400BadRequest, "NOT_A_FACT_NAME",
        $"Use 1 to {CategoryFactConfiguration.NameLength} characters, without a colon.", field);

    public static ApiError ListedTwice(string field) => new(StatusCodes.Status400BadRequest, "LISTED_TWICE",
        "This name is already in the list.", field);

    public static ApiError CombinationIncomplete(string field) => new(StatusCodes.Status400BadRequest, "COMBINATION_INCOMPLETE",
        "Choose one value for each option.", field);

    public static ApiError CombinationTwice(string field) => new(StatusCodes.Status400BadRequest, "COMBINATION_TWICE",
        "Another variant already has this combination.", field);

    public static ApiError ValueUnused(string value, string field) => new(StatusCodes.Status400BadRequest, "VALUE_UNUSED",
        $"No variant uses {value}. Add one, or remove the value.", field);

    public static ApiError PhotoNotListed(string field) => new(StatusCodes.Status400BadRequest, "PHOTO_NOT_LISTED",
        "Choose one of the product's photos.", field);

    public static ApiError CodeInUse(string code, string product, string field) => new(StatusCodes.Status400BadRequest, "CODE_IN_USE",
        $"{product} already uses the code {code}.", field);

    public static readonly ApiError CodeJustTaken = new(StatusCodes.Status409Conflict, "CODE_IN_USE",
        "Another product has just taken one of these codes. Save again to see which.");

    public static ApiError DealNotCheaper(int regularPriceCents, string field) => new(StatusCodes.Status400BadRequest, "DEAL_NOT_CHEAPER",
        $"A deal price must be lower than the regular price ({Money.Format(regularPriceCents)}).", field);
}
