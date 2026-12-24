using System.Buffers.Text;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using StoreOps.Api.Common;
using StoreOps.Api.Domain;
using StoreOps.Api.Images;

namespace StoreOps.Api.Data;

// Rebuilds the local database with demo data: dotnet run --project StoreOps.Api -- seed
//
// It deletes the database, so it only runs against a server on this machine and a database whose name
// starts with "StoreOps", with the pictures kept on this machine too. There is no override.
public static class DevSeeder
{
    public const string DemoPassword = "Demo-Pass-123!";
    public const string AdminEmail = "admin@example.test";
    public const string CustomerEmail = "customer@example.test";

    private const string StoreName = "Ansel";

    // Pictured by one of its products. Setting is where the room photos of its products were taken, and Facts are
    // the ones it asks for.
    private sealed record SeedCategory(string Name, string Line, string Picture, string Setting, string[] Facts);

    private static readonly SeedCategory[] Categories =
    [
        new("Living", "Chairs, lamps and things worth keeping", "chair", "in a living room", ["Material", "Width"]),
        new("Tech", "Sound, cameras and everyday kit", "headphones", "on a desk", ["Battery", "Connects by"]),
        new("Fashion", "Bags, knitwear and watches", "sweater", "in a hallway", ["Material"]),
        new("Kitchen", "Pans, kettles and cups", "mug", "in a kitchen", ["Holds", "Works on", "Care"]),
        new("Beauty", "Skin care and scent", "perfume", "in a bathroom", ["Skin", "Scent"]),
        new("Play", "Books, toys and training", "rings", "in a playroom", ["Material", "In the set"]),
    ];

    // Picture is what its files in SeedImages/products start with: chair.webp, chair-forest.webp for another
    // color, chair-side.webp, chair-close.webp and chair-room.webp. A Choice that shows has a front for each value
    // too, such as watch-canvas.webp. PricesCents has one price, or one for each value of Choice. Stock is all its
    // variants together. Light is the one its photos stand in, but for those in one of its colors, which have their own.
    private sealed record SeedProduct(
        string Picture, string Name, string Category, int[] PricesCents, int Stock, int DaysInStore, string Light, string Summary,
        (string Name, string Value)[] Facts, string Description, int? CompareAtPriceCents = null,
        SeedColor[]? Colors = null, SeedChoice? Choice = null, bool ChoiceShows = false, bool HasSidePhoto = false, string? PhotoOf = null);

    private sealed record SeedColor(string Name, string Swatch, string Light);

    private sealed record SeedChoice(string Name, params string[] Values);

    private static readonly SeedProduct[] Products =
    [
        new("chair", "Ridge lounge chair", "Living", [64000], 6, 3, "#FFAB2E", "Leather on a bent walnut shell",
            [("Seat height", "15 in"), ("Width", "30 in"), ("Material", "Walnut"), ("Cover", "Full-grain leather"), ("Weight", "24 lb")],
            Description: "The shell is one sheet of walnut, steamed and bent until it holds you. The leather gets softer the more you sit in it.",
            Colors: [new("Ochre", "#C98D25", "#FFAB2E"), new("Forest", "#2F5A44", "#00E092"), new("Clay", "#A84F33", "#F95F24")], HasSidePhoto: true),
        new("lamp", "Dome table lamp", "Living", [18000], 14, 76, "#FF5347", "Steel shade, warm light",
            [("Height", "18 in"), ("Width", "14 in"), ("Material", "Steel"), ("Bulb", "E26, included"), ("Cable", "6 ft")],
            Description: "The steel dome hides the bulb and sends the light down onto the table, not into your eyes.",
            Colors: [new("Red", "#D5402B", "#FF5347"), new("Chalk", "#E9E4DA", "#4D97FF")], HasSidePhoto: true),
        new("vase", "Fluted vase", "Living", [4400, 5800], 21, 89, "#A58BFF", "Stoneware, thrown by hand",
            [("Material", "Stoneware"), ("Holds", "47 oz"), ("Care", "Dishwasher safe")],
            Description: "Thrown by hand in stoneware, with a neck narrow enough to hold a few stems upright.",
            Choice: new("Height", "9 in", "12 in")),
        new("table", "Peg side table", "Living", [21000], 8, 77, "#FFA91F", "Oak, held by three wedges",
            [("Height", "19 in"), ("Width", "18 in"), ("Material", "Oak"), ("Weight", "11 lb"), ("Care", "Oil once a year")],
            Description: "The legs come up through the top and are wedged there, so there isn't a screw in it. Light enough to carry to wherever you sit.",
            HasSidePhoto: true),
        new("clock", "Quarter wall clock", "Living", [5800], 27, 65, "#4D97FF", "Easy to read, quiet at night",
            [("Width", "12 in"), ("Material", "Steel"), ("Movement", "Quartz, without a tick"), ("Runs on", "One AA battery")],
            Description: "Hang it over the bed: the hands sweep round and never tick.",
            Colors: [new("Chalk", "#ECE8DE", "#4D97FF"), new("Moss", "#3C563C", "#41C346")], HasSidePhoto: true),
        new("mirror", "Arch table mirror", "Living", [9600], 16, 73, "#F2B100", "Brass, on a travertine foot",
            [("Height", "16 in"), ("Width", "11 in"), ("Material", "Brass"), ("Base", "Travertine"), ("Weight", "6 lb")],
            Description: "Most of its six pounds are in the travertine foot, which keeps it steady on a dressing table.",
            HasSidePhoto: true),
        new("tapers", "Brass taper holders", "Living", [4800], 12, 79, "#F3B000", "A tall one and a short one",
            [("Height", "3 in and 5 in"), ("Width", "3 in"), ("Material", "Brass"), ("In the box", "2 holders, 2 candles")],
            Description: "Stand them together, or one at each end of the table. The first two candles come with them.",
            HasSidePhoto: true),
        new("headphones", "Arc headphones", "Tech", [24900], 32, 4, "#FF7D4F", "Quiet, light and made for long days",
            [("Battery", "40 hours"), ("Weight", "8.7 oz"), ("Connects by", "Bluetooth or cable"), ("Charges in", "90 minutes"),
                ("In the box", "Case and cable")],
            Description: "Soft pads, a light frame and noise canceling that knows when to stop. Forty hours on one charge.",
            Colors: [new("Bone", "#ECE6DA", "#FF7D4F"), new("Ink", "#22252A", "#4D97FF"), new("Rust", "#B9532F", "#FA5F27")],
            HasSidePhoto: true),
        new("camera", "Field camera", "Tech", [89000], 3, 6, "#4D97FF", "Full frame, one good lens",
            [("Sensor", "24 megapixels"), ("Weight", "1.3 lb"), ("Screen", "Tilting, 3 in")],
            Description: "A full-frame sensor and one very good lens. Every dial does one thing, and you can find it without looking.",
            Choice: new("Lens", "35 mm", "50 mm"), ChoiceShows: true, HasSidePhoto: true),
        new("speaker", "Hearth speaker", "Tech", [27200], 11, 103, "#FF9140", "Solid wood, room-filling sound",
            [("Power", "60 W"), ("Battery", "18 hours"), ("Connects by", "Bluetooth"), ("Weight", "7 lb"), ("Width", "12 in")],
            Description: "Two drivers in a case of solid wood. It fills a room, then runs all weekend on a charge.",
            CompareAtPriceCents: 32000, Colors: [new("Walnut", "#6B462C", "#FF9140"), new("Ash", "#CDB594", "#FBAC00")], HasSidePhoto: true),
        new("turntable", "Parlor turntable", "Tech", [34900], 3, 67, "#F86205", "Belt drive on a walnut plinth",
            [("Speeds", "33 and 45"), ("Weight", "13 lb"), ("Width", "16.5 in"), ("Connects by", "Cable"), ("In the box", "Belt, mat and cable")],
            Description: "A heavy platter, a balanced arm and a belt between the motor and your records. Set it down, level it once, and play.",
            HasSidePhoto: true),
        new("keyboard", "Low desk keyboard", "Tech", [13900], 38, 7, "#E9B600", "Soft keys in a metal case",
            [("Battery", "200 hours"), ("Weight", "1.9 lb"), ("Width", "12.5 in"), ("Connects by", "Bluetooth or cable")],
            Description: "A metal case that won't slide or flex, and a choice between keys you hear and keys you don't.",
            Colors: [new("Bone", "#E6DFD1", "#E9B600"), new("Ink", "#2B2E34", "#F8AE00")], Choice: new("Switch", "Quiet", "Clicky"), HasSidePhoto: true),
        new("pocket", "Pocket speaker", "Tech", [5900], 45, 70, "#FA5D34", "Small, loud and splashproof",
            [("Power", "8 W"), ("Battery", "18 hours"), ("Connects by", "Bluetooth"), ("Weight", "9 oz"), ("Width", "4 in")],
            Description: "Nine ounces, a loop to hang it by, and no harm done by rain or the edge of the sink.",
            CompareAtPriceCents: 7500,
            Colors: [new("Coral", "#E2512F", "#FA5D34"), new("Sky", "#6FA6CF", "#00B0FB"), new("Sand", "#D8C7A6", "#F2B100")],
            HasSidePhoto: true),
        new("tray", "Charging tray", "Tech", [7200], 2, 75, "#FFA914", "One place for a phone and keys",
            [("Material", "Oak and wool felt"), ("Weight", "14 oz"), ("Width", "9 in"), ("Power", "15 W"), ("Cable", "5 ft")],
            Description: "The round felt charges a phone, and the square one beside it is for whatever was in your pockets.",
            HasSidePhoto: true),
        new("tote", "Weekday tote", "Fashion", [28000], 9, 72, "#FF6B3D", "Full-grain leather, fits a laptop",
            [("Material", "Full-grain leather"), ("Fits", "A 14 in laptop"), ("Width", "14 in"), ("Strap drop", "9 in")],
            Description: "Its handles go over a winter coat, and a 14 inch laptop still leaves room for lunch.",
            Colors: [new("Tan", "#9C4A26", "#FF6B3D"), new("Black", "#1D1C1B", "#4D97FF")], HasSidePhoto: true),
        new("sweater", "Cable sweater", "Fashion", [12800], 48, 2, "#FF9FCB", "Thick merino that washes well",
            [("Material", "Extra fine merino"), ("Care", "Machine wash, cold"), ("Fit", "Regular")],
            Description: "Three strands of merino, knitted into deep cables. Warm without the weight, and it goes in the machine.",
            Colors: [new("Oat", "#DDD0B5", "#FF9FCB"), new("Clay", "#A8442A", "#FA5E2B"), new("Navy", "#1E3456", "#3C9AFF")],
            Choice: new("Size", "XS", "S", "M", "L", "XL"),
            HasSidePhoto: true),
        new("sunglasses", "Acetate sunglasses", "Fashion", [11200], 26, 116, "#2FD4A0", "Polarized, with a case",
            [("Lens", "Polarized"), ("Material", "Acetate"), ("Width", "5.6 in")],
            Description: "Green lenses make colors a little warmer, gray ones leave them alone, and both take the glare off water.",
            CompareAtPriceCents: 14000, Choice: new("Lens", "Green", "Gray"), ChoiceShows: true),
        new("watch", "Field watch", "Fashion", [31000], 4, 9, "#3DDC97", "Winds itself as you wear it",
            [("Movement", "Automatic"), ("Material", "Steel"), ("Width", "1.5 in"), ("Water", "To 330 ft")],
            Description: "The turn of your wrist winds it, so there's no battery to change.",
            Choice: new("Strap", "Leather", "Canvas"), ChoiceShows: true, HasSidePhoto: true),
        new("case", "Ribbed cabin case", "Fashion", [24500], 19, 8, "#A8D000", "Rolls quietly, fits overhead",
            [("Height", "22 in"), ("Width", "14 in"), ("Material", "Polycarbonate"), ("Weight", "6.6 lb"), ("Fits", "3 to 4 days")],
            Description: "A ribbed shell that hides its scratches, four double wheels and a handle that stops where you want it.",
            Colors: [new("Sage", "#959D88", "#A8D000"), new("Ink", "#23272E", "#4D97FF"), new("Clay", "#C05F42", "#FA5E2C")], HasSidePhoto: true),
        new("wallet", "Card wallet", "Fashion", [5400], 33, 74, "#FF7800", "Six cards and a folded bill",
            [("Material", "Full-grain leather"), ("Width", "4 in"), ("Fits", "6 cards")],
            Description: "Stiff on the first day, then the leather takes the shape of the cards you carry.",
            Colors: [new("Tan", "#9C4A26", "#FF7800"), new("Black", "#1D1C1B", "#FB5C3C")], HasSidePhoto: true),
        new("hoops", "Everyday hoops", "Fashion", [6800], 5, 84, "#EFB300", "Light, and never in the way",
            [("Material", "Gold over silver"), ("Width", "1.3 in"), ("Sold as", "A pair")],
            Description: "The wire closes into the hoop itself, which leaves no clasp to catch in hair or wool.",
            HasSidePhoto: true),
        new("kettle", "Pour kettle", "Kitchen", [7400], 18, 5, "#FF8F3D", "A slow, steady spout",
            [("Holds", "30 oz"), ("Works on", "Every stove"), ("Weight", "1.6 lb"), ("Body", "Enameled steel")],
            Description: "The long spout pours as slowly as you like, so coffee and tea come out the way you meant them to.",
            CompareAtPriceCents: 9500, Choice: new("Handle", "Walnut", "Black"), ChoiceShows: true, HasSidePhoto: true),
        new("skillet", "Iron skillet", "Kitchen", [5400, 7200], 0, 127, "#7F8CFF", "Seasoned and ready to use",
            [("Material", "Cast iron"), ("Weight", "4.2 lb"), ("Works on", "Every stove and the oven"), ("Care", "Hand wash")],
            Description: "Wash it by hand and dry it on the stove, and food sticks a little less every time.",
            Choice: new("Width", "8 in", "10 in")),
        new("mug", "Dipped mug", "Kitchen", [2200], 64, 83, "#3D9BFF", "Holds a proper cup",
            [("Holds", "12 oz"), ("Care", "Dishwasher safe"), ("Made of", "Stoneware")],
            Description: "Only the top half is dipped in glaze. The rest is bare stoneware, good to hold on to.",
            Colors: [new("Blue", "#2F5D8A", "#3D9BFF"), new("Red", "#B8402A", "#FB5B40")]),
        new("casserole", "Round casserole", "Kitchen", [16800], 21, 95, "#FC5853", "From the stove to the table",
            [("Holds", "4.5 qt"), ("Works on", "Every stove and the oven"), ("Weight", "10 lb"), ("Width", "9.5 in"), ("Body", "Enameled iron")],
            Description: "Thick iron that keeps a slow heat, and enamel that lets go of it in the sink. The lid sits heavy, so nothing dries out.",
            CompareAtPriceCents: 21000,
            Colors: [new("Tomato", "#A3261C", "#FC5853"), new("Sea", "#2F667D", "#00C1FE"), new("Cream", "#E4D9C0", "#EAB600")],
            HasSidePhoto: true),
        new("pepper", "Walnut pepper mill", "Kitchen", [4600], 26, 91, "#F68100", "Turned from one block",
            [("Height", "8 in"), ("Material", "Walnut"), ("Weight", "12 oz"), ("Grinder", "Ceramic, adjustable")],
            Description: "The ceramic grinder goes from coarse to fine and, unlike a steel one, can't rust.",
            HasSidePhoto: true),
        new("carafe", "Water carafe", "Kitchen", [3800], 0, 99, "#4D97FF", "Its cup is also its lid",
            [("Holds", "30 oz"), ("Made of", "Glass"), ("Height", "10 in"), ("Care", "Dishwasher safe")],
            Description: "For beside the bed: lift off the cup, pour, and put it back to keep the dust out.",
            HasSidePhoto: true),
        new("board", "Oak serving board", "Kitchen", [5800], 14, 82, "#F59900", "With a groove for the juice",
            [("Length", "16 in"), ("Material", "Oak"), ("Weight", "2.6 lb"), ("Care", "Oil once a month")],
            Description: "Carve on the side with the groove, then turn it over for bread and cheese.",
            HasSidePhoto: true),
        new("perfume", "After Rain", "Beauty", [3800, 11000, 16500], 17, 5, "#FFA53D", "Wet stone, fig leaf and cedar",
            [("Type", "Eau de parfum"), ("Notes", "Wet stone, fig, cedar"), ("Lasts", "About 8 hours")],
            Description: "It opens like a street after a shower, and by evening only the cedar is left.",
            Choice: new("Size", "10 ml", "50 ml", "100 ml"), HasSidePhoto: true, PhotoOf: "Bottle of After Rain perfume"),
        new("serum", "Night serum", "Beauty", [4800, 7200], 5, 80, "#FF7A3D", "Retinal, for the evening",
            [("Skin", "All but very dry"), ("Use", "Every other night"), ("Scent", "None")],
            Description: "A few drops every other night, on clean skin and before your cream.",
            Choice: new("Size", "30 ml", "50 ml")),
        new("cream", "Day cream", "Beauty", [3600, 5800], 37, 80, "#5FE0A4", "Light, with SPF 30",
            [("Protection", "SPF 30"), ("Skin", "All types"), ("Scent", "None")],
            Description: "Moisturizer and sunscreen in one step, light enough to go under makeup.",
            Choice: new("Size", "50 ml", "100 ml")),
        new("lipstick", "Soft matte lipstick", "Beauty", [2600], 52, 66, "#FF6A4D", "Color that stays soft",
            [("Finish", "Soft matte"), ("Skin", "All types"), ("Scent", "None"), ("Case", "Metal, made to refill")],
            Description: "When the color runs out, keep the metal case and click in a refill.",
            Colors: [new("Brick", "#8E2F24", "#FF6A4D"), new("Rose", "#C4626A", "#FF6F91"), new("Plum", "#5E2338", "#B57BFF")],
            HasSidePhoto: true),
        new("handwash", "Fig hand wash", "Beauty", [2400], 40, 71, "#B6CC00", "Green fig and cedar, in glass",
            [("Holds", "10 oz"), ("Skin", "All types"), ("Scent", "Fig and cedar"), ("Bottle", "Glass, made to refill")],
            Description: "It smells of the leaf more than the fruit, with cedar once your hands are dry.",
            HasSidePhoto: true),
        new("soap", "Olive soap and dish", "Beauty", [3200], 24, 88, "#CEC300", "A slow bar on a glazed dish",
            [("Skin", "All types"), ("Scent", "Olive leaf"), ("Dish", "Stoneware"), ("Weight", "7 oz")],
            Description: "Ridges in the dish let the bar dry between washes, and a dry bar lasts far longer.",
            HasSidePhoto: true),
        new("rings", "Stacking rings", "Play", [2800], 23, 86, "#FF5FB0", "Beech and water-based paint",
            [("Age", "From 1 year"), ("Material", "Beech"), ("In the set", "8 pieces")],
            Description: "Eight pieces to stack, roll and chew. The paint is water-based for that very reason."),
        new("novels", "Three quiet novels", "Play", [5400], 12, 69, "#8B6CFF", "A boxed set, clothbound",
            [("In the set", "3 books"), ("Binding", "Cloth"), ("Pages", "912 in all")],
            Description: "Around three hundred pages each, sewn and clothbound to stay open on the table."),
        new("kettlebell", "Kettlebell", "Play", [4800, 6200, 7800, 9400], 7, 107, "#3D7BFF", "A flat base and a smooth grip",
            [("Material", "Cast iron"), ("Grip", "1.5 in"), ("Coating", "Matte enamel")],
            Description: "Cast in one piece, with room for both hands and a base that won't roll away.",
            Choice: new("Weight", "18 lb", "26 lb", "35 lb", "44 lb")),
        new("flask", "Trail flask", "Play", [3400], 41, 1, "#22D3A5", "Cold for a day, hot for half",
            [("Holds", "25 oz"), ("Weight", "11 oz"), ("Material", "Steel"), ("Insulation", "Double wall")],
            Description: "Two steel walls with nothing in between: the coffee stays hot and the outside stays cool.",
            Colors: [new("Pine", "#2F6A5C", "#22D3A5"), new("Sun", "#F0C04A", "#EDB400")]),
        new("chess", "Walnut chess set", "Play", [12800], 11, 68, "#F39A00", "Weighted pieces, a flat board",
            [("Material", "Walnut and maple"), ("In the set", "32 pieces and a board"), ("Width", "16 in"), ("Players", "2")],
            Description: "Every piece is turned and weighted, with felt under its foot, so a move ends without a sound.",
            HasSidePhoto: true),
        new("cruiser", "Cruiser board", "Play", [11200], 17, 9, "#FF9122", "Short, quick and quiet",
            [("Material", "Maple"), ("Length", "27 in"), ("Wheels", "2.4 in, soft"), ("Weight", "5 lb")],
            Description: "The wheels are large and soft, made for cracks and rough sidewalks rather than tricks.",
            CompareAtPriceCents: 14000, HasSidePhoto: true),
    ];

    // The pictures ship with the API
    private static readonly string PicturesFolder = Path.Combine(AppContext.BaseDirectory, "Data", "SeedImages");

    public static async Task RunAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        var storage = scope.ServiceProvider.GetRequiredService<IOptions<StorageOptions>>().Value;
        EnsureSafeTarget(db.Database.GetConnectionString(), storage.ServiceUrl);

        // Before anything is deleted: without a place for the pictures the store there was stays
        await UploadImagesAsync(scope.ServiceProvider.GetRequiredService<ImageStorage>(), cancellationToken);

        await db.Database.EnsureDeletedAsync(cancellationToken);
        await db.Database.MigrateAsync(cancellationToken);
        await FillAsync(db, users, cancellationToken);
    }

    // The sample store, into a database that has only what the migrations put there
    public static async Task FillAsync(AppDbContext db, UserManager<ApplicationUser> users, CancellationToken cancellationToken)
    {
        // The demo store over the defaults a new store starts with. The phone number is one of the 555-01xx
        // numbers kept for fiction.
        var settings = await db.StoreSettings.SingleAsync(cancellationToken);
        settings.StoreName = StoreName;
        settings.ShippingFlatRateCents = 800;
        settings.FreeShippingThresholdCents = 7500;
        settings.DispatchDays = 1;
        settings.ReturnPolicy = ReturnPolicy.Refunds;
        settings.ReturnWindowDays = 30;
        settings.SupportEmail = $"help@{StoreName.ToLowerInvariant()}.example";
        settings.Tagline = "Good things, chosen to last.";
        settings.Description = "Furniture, sound, clothes and scent, chosen to last and shipped across the US.";
        settings.HeroHeadline = "Good things for";
        settings.HeroHighlight = "every part of the day";
        settings.HeroText = "Furniture, sound, clothes and scent, chosen to last.";
        settings.HeroButtonLabel = "Shop everything";
        settings.HeroImageKey = ImageKey("home", "wide");
        settings.HeroImageDarkKey = ImageKey("home", "wide-dark");
        settings.HeroTallImageKey = ImageKey("home", "tall");
        settings.HeroTallImageDarkKey = ImageKey("home", "tall-dark");
        settings.HomeSections = [HomeSection.Categories, HomeSection.NewIn, HomeSection.UnderPrice];
        settings.UnderPriceCents = 6000;
        settings.AboutText =
            $"{StoreName} started with one chair we couldn't stop sitting in, and grew one good thing at a time.\n\n" +
            "We keep the range small: six departments, and nothing in them we wouldn't use ourselves every day.";
        settings.ContactPhone = "+1 (518) 555-0142";
        settings.ContactAddress = "12 Mill Street\nHudson, NY";

        // Everything is dated from the start of the store's day, so seeding again on the same day gives the same store
        var zone = TimeZoneInfo.FindSystemTimeZoneById(settings.TimeZoneId);
        var today = StoreDays.Of(DateTime.UtcNow, zone);
        var midnight = StoreDays.StartUtc(today, zone);

        var admin = new ApplicationUser { UserName = "mara", Email = AdminEmail, EmailConfirmed = true, CreatedAtUtc = midnight.AddDays(-130) };
        await Succeed(users.CreateAsync(admin, DemoPassword));
        await Succeed(users.AddToRoleAsync(admin, Roles.Admin));

        var categories = Categories.ToDictionary(
            c => c.Name,
            c => new Category
            {
                Name = c.Name,
                Line = c.Line,
                ImageKey = ImageKey("products", c.Picture),
                Facts = c.Facts.Select((name, i) => new CategoryFact { Name = name, Position = i }).ToList(),
            });

        // A minute between the products of one day, so the newest always come in the same order
        var products = Products
            .Select((p, i) => NewProduct(p, categories[p.Category], midnight.AddDays(-p.DaysInStore).AddMinutes(-i)))
            .ToDictionary(p => p.Name);
        db.Products.AddRange(products.Values);

        var orders = new DemoOrders(products, settings, admin.Id, today).Create();
        var firstOrders = orders.Where(o => o.User is not null).DistinctBy(o => o.User).ToList();
        // Only the demo customer can sign in: the others have no password
        foreach (var user in firstOrders.Select(o => o.User!))
            await Succeed(user.Email == CustomerEmail ? users.CreateAsync(user, DemoPassword) : users.CreateAsync(user));
        db.Orders.AddRange(orders);
        db.UserAddresses.AddRange(firstOrders.Select(o => new UserAddress { UserId = o.User!.Id, Address = o.ShipTo, IsDefault = true }));

        var customer = firstOrders[0].User!;
        db.CartItems.AddRange(
            new CartItem { UserId = customer.Id, Variant = products["Dipped mug"].Variants[0], Quantity = 2, AddedAtUtc = midnight },
            new CartItem { UserId = customer.Id, Variant = products["Stacking rings"].Variants[0], Quantity = 1, AddedAtUtc = midnight });

        // Every second customer subscribed with their first order
        var subscribers = firstOrders.Where((_, i) => i % 2 == 0)
            .Select(o => new NewsletterSubscriber { Email = o.Email, UnsubscribeToken = NewToken(), SubscribedAtUtc = o.PlacedAtUtc })
            .ToList();
        db.NewsletterSubscribers.AddRange(subscribers);
        await db.SaveChangesAsync(cancellationToken);

        db.ActivityLog.AddRange(orders.SelectMany(ActivityOf));
        db.ActivityLog.AddRange(firstOrders.Select(o => Logged(
            o.User!.CreatedAtUtc, ActivityAction.UserRegistered, ActivityEntity.User, o.User.Id, null, new { username = o.User.UserName })));
        db.ActivityLog.AddRange(subscribers.Select(s => new ActivityLogEntry
        {
            Action = ActivityAction.NewsletterSubscribed,
            EntityType = ActivityEntity.NewsletterSubscriber,
            EntityId = s.Id,
            OccurredAtUtc = s.SubscribedAtUtc,
        }));
        await db.SaveChangesAsync(cancellationToken);
    }

    // What the store would have logged: the order, then each step it took
    private static IEnumerable<ActivityLogEntry> ActivityOf(Order order)
    {
        yield return Logged(order.PlacedAtUtc, ActivityAction.OrderCreated, ActivityEntity.Order, order.Id, null,
            new { order.OrderNumber, order.TotalCents, refunded = false });

        foreach (var (from, to) in order.StatusHistory.Zip(order.StatusHistory.Skip(1)))
            yield return Logged(to.ChangedAtUtc, ActivityAction.OrderStatusChanged, ActivityEntity.Order, order.Id, to.ChangedByUserId,
                new
                {
                    order.OrderNumber,
                    from = from.Status,
                    to = to.Status,
                    refundedCents = to.Status is OrderStatus.Cancelled or OrderStatus.Refunded ? order.TotalCents : (int?)null,
                });
    }

    private static ActivityLogEntry Logged(
        DateTime atUtc, ActivityAction action, ActivityEntity entity, int entityId, int? actorUserId, object details)
    {
        var entry = Activity.Entry(action, entity, entityId, actorUserId, details, TimeProvider.System);
        entry.OccurredAtUtc = atUtc;
        return entry;
    }

    // Those that aren't there yet: a key is made from the picture itself, so one that's there is the same
    public static async Task UploadImagesAsync(ImageStorage images, CancellationToken ct)
    {
        foreach (var file in Directory.EnumerateFiles(PicturesFolder, "*.webp", SearchOption.AllDirectories))
        {
            var key = ImageKey(Path.GetFileName(Path.GetDirectoryName(file))!, Path.GetFileNameWithoutExtension(file));
            if (!await images.ExistsAsync(key, ct))
                await images.PutAsync(key, await File.ReadAllBytesAsync(file, ct), "image/webp", ct);
        }
    }

    // Refuses anything but a StoreOps database and a picture store on this machine
    public static void EnsureSafeTarget(string? connectionString, string? storageUrl)
    {
        var target = new SqlConnectionStringBuilder(connectionString);
        var host = target.DataSource.Split(',')[0].Trim();
        if (host.StartsWith("tcp:", StringComparison.OrdinalIgnoreCase)) host = host[4..];

        if (host is not ("localhost" or "127.0.0.1" or "::1" or "(local)" or "."))
            throw new InvalidOperationException($"Refusing to seed: the database server '{host}' is not on this machine.");

        if (!target.InitialCatalog.StartsWith("StoreOps", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException(
                $"Refusing to seed: the database '{target.InitialCatalog}' is not a StoreOps database.");

        // Without an address it's Amazon's own
        if (!Uri.TryCreate(storageUrl, UriKind.Absolute, out var storage) || !storage.IsLoopback)
            throw new InvalidOperationException($"Refusing to seed: the picture store '{storageUrl}' is not on this machine.");
    }

    private static Product NewProduct(SeedProduct seed, Category category, DateTime createdAtUtc)
    {
        List<ProductOption> options = [];
        if (seed.Colors is not null)
            options.Add(new ProductOption
            {
                Name = "Color",
                Values = seed.Colors.Select((c, i) => new ProductOptionValue { Name = c.Name, Swatch = c.Swatch, Position = i }).ToList(),
            });
        if (seed.Choice is not null)
            options.Add(new ProductOption
            {
                Name = seed.Choice.Name,
                Position = options.Count,
                Values = seed.Choice.Values.Select((name, i) => new ProductOptionValue { Name = name, Position = i }).ToList(),
            });

        // One for each combination, or the one every product has
        List<ProductOptionValue[]> combinations = [[]];
        foreach (var option in options)
            combinations = combinations.SelectMany(_ => option.Values, (values, value) => (ProductOptionValue[])[.. values, value]).ToList();

        var photos = PhotosOf(seed);
        return new Product
        {
            Category = category,
            Name = seed.Name,
            Summary = seed.Summary,
            Description = seed.Description,
            CreatedAtUtc = createdAtUtc,
            Photos = photos,
            Facts = seed.Facts.Select((f, i) => new ProductFact { Name = f.Name, Value = f.Value, Position = i }).ToList(),
            Options = options,
            Variants = combinations.Select((values, i) => new ProductVariant
            {
                Name = string.Join(", ", values.Select(v => v.Name)),
                PriceCents = seed.PricesCents[seed.PricesCents.Length == 1 ? 0 : values[^1].Position],
                CompareAtPriceCents = seed.CompareAtPriceCents,
                // Spread evenly, with what's left over on the first ones
                Stock = seed.Stock / combinations.Count + (i < seed.Stock % combinations.Count ? 1 : 0),
                ImageKey = seed.Colors is not null || seed.ChoiceShows ? photos[values[0].Position].ImageKey : null,
                Position = i,
                Values = values.Select(v => new ProductVariantValue { Value = v }).ToList(),
            }).ToList(),
        };
    }

    // The front, or one for each color or each value of a choice that shows, then the other side where there is one,
    // a close-up, and one in a room. The side of something in several colors shows them all together.
    private static List<ProductPhoto> PhotosOf(SeedProduct seed)
    {
        var name = seed.PhotoOf ?? seed.Name;
        List<ProductPhoto> photos =
            seed.Colors is { } colors ? [.. colors.Select((c, i) => CutOut(Suffix(i, c.Name), $"{name} in {c.Name.ToLowerInvariant()}", c.Light))]
            : seed.ChoiceShows ? [.. seed.Choice!.Values.Select((v, i) => CutOut(Suffix(i, v), $"{name}, {$"{v} {seed.Choice.Name}".ToLowerInvariant()}", seed.Light))]
            : [CutOut("", name, seed.Light)];
        if (seed.HasSidePhoto)
            photos.Add(CutOut("-side", seed.Colors is null ? $"{name} from another side" : $"{name} in every color", seed.Light));
        photos.Add(Photo("-close", $"{name} up close", seed.Light));
        photos.Add(Photo("-room", $"{name} {Categories.Single(c => c.Name == seed.Category).Setting}", seed.Light));

        for (var i = 0; i < photos.Count; i++)
            photos[i].Position = i;
        return photos;

        // The first is the one on the product's own picture
        static string Suffix(int index, string value) => index == 0 ? "" : $"-{value.ToLowerInvariant().Replace(" ", "")}";
        ProductPhoto Photo(string suffix, string altText, string light) =>
            new() { ImageKey = ImageKey("products", seed.Picture + suffix), AltText = altText, Light = light };
        ProductPhoto CutOut(string suffix, string altText, string light)
        {
            var photo = Photo(suffix, altText, light);
            photo.IsCutOut = true;
            return photo;
        }
    }

    // Browsers keep an image for a year, so a picture that changes needs a new key: part of it is a hash of the file
    private static string ImageKey(string folder, string picture)
    {
        var hash = SHA256.HashData(File.ReadAllBytes(Path.Combine(PicturesFolder, folder, $"{picture}.webp")));
        return $"seed/{folder}/{picture}-{Convert.ToHexStringLower(hash)[..8]}.webp";
    }

    private static string NewToken() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));

    private static async Task Succeed(Task<IdentityResult> operation)
    {
        var result = await operation;
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}
