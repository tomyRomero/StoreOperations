using StoreOps.Api.Common;

namespace StoreOps.Api.Checkouts.Services;

public static class CheckoutErrors
{
    public static readonly ApiError UnknownAddress = new(StatusCodes.Status400BadRequest, "UNKNOWN_ADDRESS",
        "Choose one of your saved addresses.", Field: "addressId");

    public static readonly ApiError GuestCheckoutOff = new(StatusCodes.Status403Forbidden, "GUEST_CHECKOUT_OFF",
        "Sign in or create an account to check out.");

    public static readonly ApiError CartEmpty = new(StatusCodes.Status409Conflict, "CART_EMPTY",
        "Your bag is empty.");

    public static readonly ApiError CartNotReady = new(StatusCodes.Status409Conflict, "CART_NOT_READY",
        "Some items in your bag can't be bought right now. Check your bag and try again.");

    public static readonly ApiError AddressNotTaxable = new(StatusCodes.Status400BadRequest, "ADDRESS_NOT_TAXABLE",
        "We couldn't work out the sales tax for this address. Check the street, city, state and ZIP code.");

    public static readonly ApiError PaymentInProgress = new(StatusCodes.Status409Conflict, "PAYMENT_IN_PROGRESS",
        "This checkout is already being paid. Wait for the confirmation.");

    public static readonly ApiError CheckoutChanged = new(StatusCodes.Status409Conflict, "CHECKOUT_CHANGED",
        "Your checkout changed in another tab. Try again.");
}
