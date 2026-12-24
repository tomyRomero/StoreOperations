using System.ComponentModel.DataAnnotations;
using System.Reflection;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Account.Models;
using StoreOps.Api.Auth.Models;
using StoreOps.Api.Catalog.Models;
using StoreOps.Api.Checkouts.Models;
using StoreOps.Api.Contact.Models;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;
using StoreOps.Api.Emails;
using StoreOps.Api.Newsletter.Models;
using StoreOps.Api.Orders.Models;
using StoreOps.Api.Settings.Models;

namespace StoreOps.Api.Tests.Data;

public class RequestLimitsTests
{
    // Each request and where its text is saved, in columns of the same name
    private static readonly (Type Request, Type SavedIn)[] Requests =
    [
        (typeof(RegisterRequest), typeof(ApplicationUser)),
        (typeof(RegisterRequest), typeof(EmailOutboxMessage)),
        (typeof(AddressRequest), typeof(PostalAddress)),
        (typeof(GuestCheckoutRequest), typeof(Checkout)),
        (typeof(CategoryRequest), typeof(Category)),
        (typeof(ProductRequest), typeof(Product)),
        (typeof(OptionRequest), typeof(ProductOption)),
        (typeof(OptionValueRequest), typeof(ProductOptionValue)),
        (typeof(OptionValueRequest), typeof(ProductVariant)),
        (typeof(OptionValueRequest), typeof(CheckoutLine)),
        (typeof(OptionValueRequest), typeof(OrderLine)),
        (typeof(VariantRequest), typeof(ProductVariant)),
        (typeof(PhotoRequest), typeof(ProductPhoto)),
        (typeof(FactRequest), typeof(ProductFact)),
        (typeof(UpdateOrderRequest), typeof(Order)),
        (typeof(UpdateOrderRequest), typeof(OrderStatusChange)),
        (typeof(SubscribeRequest), typeof(NewsletterSubscriber)),
        (typeof(NewsletterRequest), typeof(EmailOutboxMessage)),
        (typeof(ContactRequest), typeof(EmailOutboxMessage)),
        (typeof(UpdateStoreSettingsRequest), typeof(StoreSettings)),
        (typeof(UpdateStorefrontRequest), typeof(StoreSettings)),
    ];

    // A variant is named after up to three values, with ", " between them
    private const int OtherValues = 2 * (40 + 2);

    // Text saved under another name, or with more characters around it
    private static readonly Dictionary<(Type Request, string Field, Type SavedIn), (string Column, int Added)> SavedAs = new()
    {
        [(typeof(RegisterRequest), "Email", typeof(EmailOutboxMessage))] = ("ToAddress", 0),
        [(typeof(ContactRequest), "Email", typeof(EmailOutboxMessage))] = ("ReplyToAddress", 0),
        [(typeof(ContactRequest), "Subject", typeof(EmailOutboxMessage))] = ("Subject", StoreEmails.ContactSubjectPrefix.Length),
        [(typeof(OptionValueRequest), "Name", typeof(ProductVariant))] = ("Name", OtherValues),
        [(typeof(OptionValueRequest), "Name", typeof(CheckoutLine))] = ("VariantName", OtherValues),
        [(typeof(OptionValueRequest), "Name", typeof(OrderLine))] = ("VariantName", OtherValues),
    };

    // Longer text would fail only as it's saved: a server error, after whatever the request already did
    [Fact]
    public void No_request_takes_longer_text_than_its_column_holds()
    {
        using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer().Options);
        var columns = db.Model.GetEntityTypes()
            .SelectMany(e => e.GetProperties().Concat(e.GetComplexProperties().SelectMany(c => c.ComplexType.GetProperties())))
            .ToLookup(c => c.DeclaringType.ClrType);

        foreach (var (request, savedIn) in Requests)
        {
            var saved = 0;
            foreach (var field in request.GetProperties().Where(p => p.PropertyType == typeof(string)))
            {
                var (name, added) = SavedAs.GetValueOrDefault((request, field.Name, savedIn), (field.Name, 0));
                var limit = field.GetCustomAttribute<StringLengthAttribute>()?.MaximumLength + added;
                foreach (var column in columns[savedIn].Where(c => c.Name.Equals(name, StringComparison.OrdinalIgnoreCase)))
                {
                    saved++;
                    var length = column.GetMaxLength();
                    Assert.True(length is null || limit <= length, $"{request.Name}.{field.Name} saves up to {limit} characters, its column holds {length}.");
                }
            }
            Assert.True(saved > 0, $"{request.Name} has no text that's saved in {savedIn.Name}.");
        }
    }
}
