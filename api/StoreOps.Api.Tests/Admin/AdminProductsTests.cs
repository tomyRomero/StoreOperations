using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Admin;

public class AdminProductsTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Admins_can_add_a_product_and_customers_can_find_it()
    {
        var admin = await api.CreateAdminClientAsync();
        var request = await NewProductAsync(admin, "Gouache Set", priceCents: 2750, stock: 12);

        var response = await admin.PostAsJsonAsync("/api/admin/products", request, Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var product = await BodyOf(response);
        var id = product.GetProperty("id").GetInt32();
        Assert.Equal($"/api/admin/products/{id}", response.Headers.Location?.AbsolutePath);

        var inStore = await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>($"/api/products/{id}", Ct);
        Assert.Equal("Gouache Set", inStore.GetProperty("name").GetString());
        Assert.Equal(2750, inStore.GetProperty("priceCents").GetInt32());
        Assert.Equal(12, inStore.GetProperty("stock").GetInt32());
    }

    [Fact]
    public async Task Adding_a_product_is_recorded_with_the_admin_who_did_it()
    {
        var admin = await api.CreateAdminClientAsync();
        var adminId = (await admin.GetFromJsonAsync<JsonElement>("/api/auth/me", Ct)).GetProperty("id").GetInt32();

        var id = await CreateAsync(admin, "Palette Knife");

        await using var db = api.CreateContext();
        var entry = await db.ActivityLog.SingleAsync(e => e.EntityType == ActivityEntity.Product && e.EntityId == id, Ct);
        Assert.Equal(ActivityAction.ProductCreated, entry.Action);
        Assert.Equal(adminId, entry.ActorUserId);
        Assert.Contains("Palette Knife", entry.DetailsJson);
    }

    [Fact]
    public async Task Two_products_in_the_store_cannot_share_a_name()
    {
        var admin = await api.CreateAdminClientAsync();
        await CreateAsync(admin, "Sketchbook");

        var response = await admin.PostAsJsonAsync("/api/admin/products", await NewProductAsync(admin, "SKETCHBOOK "), Ct);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("PRODUCT_EXISTS", await CodeOf(response));
    }

    [Fact]
    public async Task A_product_needs_a_category_that_exists()
    {
        var admin = await api.CreateAdminClientAsync();
        var request = await NewProductAsync(admin, "Orphan Brush");
        request["categoryId"] = 999999;

        var response = await admin.PostAsJsonAsync("/api/admin/products", request, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await BodyOf(response)).GetProperty("errors").TryGetProperty("categoryId", out _));
    }

    [Fact]
    public async Task An_edit_based_on_an_old_copy_is_refused()
    {
        var admin = await api.CreateAdminClientAsync();
        var id = await CreateAsync(admin, "Masking Fluid");
        var opened = await GetAsync(admin, id);

        var first = await admin.PutAsJsonAsync($"/api/admin/products/{id}", EditOf(opened, p => p["variants"]![0]!["stock"] = 5), Ct);
        var second = await admin.PutAsJsonAsync($"/api/admin/products/{id}", EditOf(opened, p => p["summary"] = "For watercolor"), Ct);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("EDIT_CONFLICT", await CodeOf(second));
        Assert.Equal(5, (await GetAsync(admin, id)).GetProperty("variants")[0].GetProperty("stock").GetInt32());
    }

    [Fact]
    public async Task An_edit_that_started_before_an_order_took_stock_is_refused()
    {
        var admin = await api.CreateAdminClientAsync();
        var sweater = await api.AddSweaterAsync();
        var opened = await GetAsync(admin, sweater.Id);
        var customer = await api.CreateCustomerClientAsync();
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId = sweater.Large, quantity = 1 }, Ct);
        await api.WebhookArrivesAsync(await api.PayForCartAsync(customer, sweater.Large));

        // Only the name changes, but the stock it was opened with would be saved along with it
        var response = await admin.PutAsJsonAsync($"/api/admin/products/{sweater.Id}",
            EditOf(opened, p => p["name"] = $"Cardigan {sweater.Id}"), Ct);

        Assert.Equal("EDIT_CONFLICT", await CodeOf(response));
    }

    // What the store was made to sell: things with two options, with one, and with none
    [Theory]
    [InlineData("Wool Sweater", new[] { "XS", "S", "M", "L", "XL" }, new[] { "Oat", "Moss", "Night" }, "M, Moss")]
    [InlineData("Headphones", null, new[] { "Black", "Silver", "Sand" }, "Silver")]
    [InlineData("Field Guide", null, null, "")]
    public async Task Any_kind_of_product_can_be_set_up_bought_refunded_and_restocked(
        string name, string[]? sizes, string[]? colors, string bought)
    {
        var admin = await api.CreateAdminClientAsync();
        var request = await NewProductAsync(admin, name);
        var options = new[] { (Name: "Size", Values: sizes), (Name: "Color", Values: colors) }.Where(o => o.Values is not null).ToList();
        request["options"] = JsonSerializer.SerializeToNode(options.Select(o => new { name = o.Name, values = o.Values!.Select(v => new { name = v, swatch = "" }) }));
        var combinations = options.Aggregate(new[] { Array.Empty<string>() }.AsEnumerable(),
            (all, option) => all.SelectMany(picked => option.Values!.Select(value => picked.Append(value).ToArray())));
        request["variants"] = JsonSerializer.SerializeToNode(combinations.Select(values => new { values, priceCents = 4000, stock = 4 }));

        var created = await BodyOf(await admin.PostAsJsonAsync("/api/admin/products", request, Ct));
        var variantId = created.GetProperty("variants").EnumerateArray()
            .Single(v => PickOf(v) == bought).GetProperty("id").GetInt32();
        var customer = await api.CreateCustomerClientAsync();
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId, quantity = 3 }, Ct);
        var sale = await api.PayForCartAsync(customer, variantId);
        await api.WebhookArrivesAsync(sale);
        var sold = await StocksAsync(admin, created);

        var number = (await customer.GetFromJsonAsync<JsonElement>("/api/account/orders", Ct)).GetProperty("items")[0].GetProperty("orderNumber").GetString();
        var order = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/orders/{number}", Ct);
        var refunded = await admin.PutAsJsonAsync($"/api/admin/orders/{number}",
            new { status = "refunded", confirmRefund = true, rowVersion = order.GetProperty("rowVersion").GetString() }, Ct);

        Assert.Equal((sizes?.Length ?? 1) * (colors?.Length ?? 1), sold.Count);
        Assert.All(sold, v => Assert.Equal(v.Key == bought ? 1 : 4, v.Value));
        var line = Assert.Single(order.GetProperty("lines").EnumerateArray());
        Assert.Equal((name, bought), (line.GetProperty("name").GetString(), line.GetProperty("variantName").GetString()));
        Assert.Equal(HttpStatusCode.OK, refunded.StatusCode);
        Assert.Contains(sale.Intent.Id, api.Payments.Refunds);
        Assert.All(await StocksAsync(admin, created), v => Assert.Equal(4, v.Value));
        await using var db = api.CreateContext();
        var email = await db.EmailOutbox.SingleAsync(m => m.ToAddress == sale.Email && m.Kind == EmailKind.OrderConfirmation, Ct);
        Assert.Contains(bought == "" ? $"3 x {name} " : $"3 x {name} ({bought}) ", email.TextBody);
    }

    [Fact]
    public async Task Renaming_and_swapping_values_keeps_the_variants_and_one_that_is_dropped_is_archived()
    {
        var admin = await api.CreateAdminClientAsync();
        var sweater = await api.AddSweaterAsync();
        var customer = await api.CreateCustomerClientAsync();
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId = sweater.Medium, quantity = 1 }, Ct);
        await customer.PostAsJsonAsync("/api/cart/items", new { variantId = sweater.Large, quantity = 1 }, Ct);

        // M and L trade names, and the option is spelled differently
        var renamed = await admin.PutAsJsonAsync($"/api/admin/products/{sweater.Id}", EditOf(await GetAsync(admin, sweater.Id), p =>
        {
            p["options"]![0]!["name"] = "SIZE";
            p["options"]![0]!["values"]![0]!["name"] = "L";
            p["options"]![0]!["values"]![1]!["name"] = "M";
            p["variants"]![0]!["values"]![0] = "L";
            p["variants"]![1]!["values"]![0] = "M";
        }), Ct);
        var swapped = await customer.GetFromJsonAsync<JsonElement>("/api/cart", Ct);
        var dropped = await admin.PutAsJsonAsync($"/api/admin/products/{sweater.Id}", EditOf(await GetAsync(admin, sweater.Id), p =>
        {
            p["options"]![0]!["values"]!.AsArray().RemoveAt(1);
            p["variants"]!.AsArray().RemoveAt(1);
        }), Ct);
        var left = await customer.GetFromJsonAsync<JsonElement>("/api/cart", Ct);

        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);
        Assert.Equal([(sweater.Medium, "L", null), (sweater.Large, "M", null)], LinesOf(swapped));
        Assert.Equal(HttpStatusCode.OK, dropped.StatusCode);
        Assert.Equal([(sweater.Medium, "L", null), (sweater.Large, "M", "unavailable")], LinesOf(left));

        static IEnumerable<(int, string?, string?)> LinesOf(JsonElement cart) => cart.GetProperty("lines").EnumerateArray()
            .Select(l => (l.GetProperty("variantId").GetInt32(), l.GetProperty("variantName").GetString(), l.GetProperty("issue").GetString()));
    }

    [Theory]
    [InlineData("a missing value", "variants[1].values")]
    [InlineData("a double combination", "variants[1].values")]
    [InlineData("a value nobody uses", "options[0].values[2].name")]
    [InlineData("a code in use", "variants[1].code")]
    [InlineData("too many options", "options")]
    [InlineData("a photo never uploaded", "photos[1].imageKey")]
    [InlineData("a photo the product doesn't have", "variants[1].imageKey")]
    [InlineData("a fact listed twice", "facts[1].name")]
    public async Task A_product_that_does_not_fit_together_is_refused_at_the_field_to_fix(string mistake, string field)
    {
        var admin = await api.CreateAdminClientAsync();
        var sweater = await api.AddSweaterAsync();
        var code = $"SW-{sweater.Id}";
        var other = await api.AddSweaterAsync();
        await admin.PutAsJsonAsync($"/api/admin/products/{other.Id}",
            EditOf(await GetAsync(admin, other.Id), p => p["variants"]![0]!["code"] = code), Ct);

        var response = await admin.PutAsJsonAsync($"/api/admin/products/{sweater.Id}", EditOf(await GetAsync(admin, sweater.Id), p =>
        {
            switch (mistake)
            {
                case "a missing value":
                    p["variants"]![1]!["values"] = new JsonArray();
                    break;
                case "a double combination":
                    p["variants"]![1]!["values"]![0] = "m";
                    break;
                case "a value nobody uses":
                    p["options"]![0]!["values"]!.AsArray().Add(new JsonObject { ["name"] = "XL" });
                    break;
                case "a code in use":
                    p["variants"]![1]!["code"] = code.ToLowerInvariant();
                    break;
                case "too many options":
                    for (var i = 0; i < 3; i++)
                        p["options"]!.AsArray().Add(new JsonObject { ["name"] = $"Extra {i}", ["values"] = new JsonArray(new JsonObject { ["name"] = "One" }) });
                    break;
                case "a photo never uploaded":
                    p["photos"]!.AsArray().Add(new JsonObject { ["imageKey"] = "images/never-uploaded.png" });
                    break;
                case "a photo the product doesn't have":
                    p["variants"]![1]!["imageKey"] = "seed/products/finebrush.png";
                    break;
                default:
                    p["facts"] = new JsonArray(
                        new JsonObject { ["name"] = "Material", ["value"] = "Wool" }, new JsonObject { ["name"] = "material", ["value"] = "Cotton" });
                    break;
            }
        }), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal([field], (await BodyOf(response)).GetProperty("errors").EnumerateObject().Select(e => e.Name));
    }

    [Fact]
    public async Task A_deal_keeps_each_regular_price_as_the_was_price_until_it_ends()
    {
        var admin = await api.CreateAdminClientAsync();
        var sweater = await api.AddSweaterAsync();

        var started = await BodyOf(await SetDealAsync(admin, sweater.Id, "Autumn offer", (sweater.Medium, 3500)));
        var changed = await BodyOf(await SetDealAsync(admin, sweater.Id, null, (sweater.Large, 3000)));
        var ended = await BodyOf(await admin.PutAsJsonAsync($"/api/admin/products/{sweater.Id}", EditOf(changed, p =>
        {
            foreach (var variant in p["variants"]!.AsArray())
            {
                variant!["priceCents"] = (variant["compareAtPriceCents"] ?? variant["priceCents"])!.DeepClone();
                variant["compareAtPriceCents"] = null;
            }
        }), Ct));

        Assert.Equal("Autumn offer", started.GetProperty("dealDescription").GetString());
        Assert.Equal([(3500, 4000), (4500, null)], PricesOf(started));
        Assert.Equal([(3500, 4000), (3000, 4500)], PricesOf(changed));
        Assert.Equal([(4000, null), (4500, null)], PricesOf(ended));
        Assert.Equal(JsonValueKind.Null, ended.GetProperty("dealDescription").ValueKind);
        await using var db = api.CreateContext();
        var told = await db.ActivityLog.Where(e => e.EntityType == ActivityEntity.Product && e.EntityId == sweater.Id)
            .OrderBy(e => e.Id).Select(e => e.Action).ToListAsync(Ct);
        Assert.Equal([ActivityAction.DealStarted, ActivityAction.ProductUpdated, ActivityAction.DealEnded], told);
    }

    [Fact]
    public async Task The_store_lists_a_product_when_one_variant_fits_every_filter()
    {
        var admin = await api.CreateAdminClientAsync();
        var name = $"Fair Isle {Guid.NewGuid():N}";
        var sweater = await api.AddSweaterAsync(mediums: 3, larges: 0, name: name);
        await SetDealAsync(admin, sweater.Id, null, (sweater.Large, 3000));

        // The large is on a deal and sold out, the medium is neither
        var onDeal = await StoreAsync("onDeal=true");
        var both = await StoreAsync("onDeal=true&inStock=true");
        var cheapInStock = await StoreAsync("inStock=true&maxPriceCents=3500");

        var card = Assert.Single(onDeal);
        Assert.Equal((3000, 4000, 4500, 3), (
            card.GetProperty("priceCents").GetInt32(), card.GetProperty("maxPriceCents").GetInt32(),
            card.GetProperty("compareAtPriceCents").GetInt32(), card.GetProperty("stock").GetInt32()));
        Assert.Empty(both);
        Assert.Empty(cheapInStock);

        async Task<List<JsonElement>> StoreAsync(string filters) =>
            (await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>($"/api/products?search={name}&{filters}", Ct))
                .GetProperty("items").EnumerateArray().ToList();
    }

    [Fact]
    public async Task The_store_filters_by_options_that_one_variant_has_and_by_facts()
    {
        var admin = await api.CreateAdminClientAsync();
        var name = $"Lambswool {Guid.NewGuid():N}";
        var sweater = await NewProductAsync(admin, name);
        sweater["options"] = JsonSerializer.SerializeToNode(new[]
        {
            new { name = "Color", values = new[] { new { name = "Red" }, new { name = "Blue" } } },
            new { name = "Size", values = new[] { new { name = "M" }, new { name = "L" } } },
        });
        sweater["variants"] = JsonSerializer.SerializeToNode(new[]
        {
            new { values = new[] { "Red", "M" }, priceCents = 4000, stock = 3 },
            new { values = new[] { "Blue", "L" }, priceCents = 4500, stock = 0 },
        });
        sweater["facts"] = JsonSerializer.SerializeToNode(new[]
        {
            new { name = "Material", value = "Wool" },
            new { name = "Season", value = "Winter" },
        });
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/products", sweater, Ct)).StatusCode);

        Assert.True(await ListsItAsync("option=color:red&option=size:m&inStock=true"));
        Assert.True(await ListsItAsync("option=Color:Blue&option=Color:Red&inStock=true"));
        Assert.True(await ListsItAsync("fact=Material:Cotton&fact=material:wool&fact=Season:Winter"));
        // The blue one is sold out, costs more and doesn't come in a medium
        Assert.False(await ListsItAsync("option=Color:Blue&inStock=true"));
        Assert.False(await ListsItAsync("option=Color:Blue&maxPriceCents=4000"));
        Assert.False(await ListsItAsync("option=Color:Blue&option=Size:M"));
        Assert.False(await ListsItAsync("fact=Material:Wool&fact=Season:Summer"));

        async Task<bool> ListsItAsync(string filters) =>
            (await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>($"/api/products?search={name}&{filters}", Ct))
                .GetProperty("totalCount").GetInt32() == 1;
    }

    [Fact]
    public async Task A_deal_price_must_be_below_the_regular_price()
    {
        var admin = await api.CreateAdminClientAsync();
        var sweater = await api.AddSweaterAsync();

        var response = await SetDealAsync(admin, sweater.Id, null, (sweater.Medium, 3000), (sweater.Large, 4500));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await BodyOf(response)).GetProperty("errors").TryGetProperty("variants[1].priceCents", out _));
        Assert.Equal([(4000, null), (4500, null)], PricesOf(await GetAsync(admin, sweater.Id)));
    }

    [Fact]
    public async Task Archiving_takes_a_product_out_of_the_store_and_frees_its_name()
    {
        var admin = await api.CreateAdminClientAsync();
        var id = await CreateAsync(admin, "Drawing Board");

        var archived = await admin.PostAsync($"/api/admin/products/{id}/archive", null, Ct);
        var replacement = await admin.PostAsJsonAsync("/api/admin/products", await NewProductAsync(admin, "Drawing Board"), Ct);
        var restore = await admin.PostAsync($"/api/admin/products/{id}/restore", null, Ct);
        var edit = await admin.PutAsJsonAsync($"/api/admin/products/{id}", EditOf(await GetAsync(admin, id), p => p["summary"] = "Back soon"), Ct);

        Assert.Equal(HttpStatusCode.OK, archived.StatusCode);
        Assert.NotEqual(JsonValueKind.Null, (await BodyOf(archived)).GetProperty("archivedAtUtc").ValueKind);
        Assert.Equal(HttpStatusCode.NotFound, (await api.Factory.CreateClient().GetAsync($"/api/products/{id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, replacement.StatusCode);
        // Its name is taken again, so it can't come back, and an archived product can't be edited
        Assert.Equal("PRODUCT_EXISTS", await CodeOf(restore));
        Assert.Equal("PRODUCT_ARCHIVED", await CodeOf(edit));
    }

    [Fact]
    public async Task A_restored_product_is_back_in_the_store()
    {
        var admin = await api.CreateAdminClientAsync();
        var id = await CreateAsync(admin, "Mahl Stick");
        await admin.PostAsync($"/api/admin/products/{id}/archive", null, Ct);

        var restored = await admin.PostAsync($"/api/admin/products/{id}/restore", null, Ct);

        Assert.Equal(HttpStatusCode.OK, restored.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.Factory.CreateClient().GetAsync($"/api/products/{id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task The_admin_list_can_show_archived_products_and_search()
    {
        var admin = await api.CreateAdminClientAsync();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        await CreateAsync(admin, $"Kept {suffix}");
        var gone = await CreateAsync(admin, $"Gone {suffix}");
        await admin.PostAsync($"/api/admin/products/{gone}/archive", null, Ct);

        var active = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={suffix}", Ct);
        var archived = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={suffix}&status=archived", Ct);
        var all = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={suffix}&status=all", Ct);

        Assert.Equal([$"Kept {suffix}"], NamesIn(active));
        Assert.Equal([$"Gone {suffix}"], NamesIn(archived));
        Assert.Equal([$"Gone {suffix}", $"Kept {suffix}"], NamesIn(all));
    }

    [Fact]
    public async Task The_admin_list_filters_by_category_stock_level_and_deal()
    {
        var admin = await api.CreateAdminClientAsync();
        var (suffix, _, low, _) = await ThreeProductsAsync(admin);
        int easels;
        await using (var db = api.CreateContext())
        {
            var category = db.Categories.Add(new Category { Name = $"Easels {suffix}", ImageKey = "seed/categories/paint.jpg" }).Entity;
            await db.SaveChangesAsync(Ct);
            easels = category.Id;
        }
        await admin.PostAsJsonAsync("/api/admin/products/bulk", new { ids = new[] { low }, action = "move", categoryId = easels }, Ct);

        // The low-stock threshold is the Store setting's default, 5
        Assert.Equal([$"Sold out {suffix}"], await NamesAsync(admin, suffix, "stock=sold_out"));
        Assert.Equal([$"Low {suffix}"], await NamesAsync(admin, suffix, "stock=low"));
        Assert.Equal([$"Plenty {suffix}"], await NamesAsync(admin, suffix, "stock=in_stock"));
        Assert.Equal([$"Plenty {suffix}"], await NamesAsync(admin, suffix, "onDeal=true"));
        Assert.Equal([$"Low {suffix}"], await NamesAsync(admin, suffix, $"categoryId={easels}"));
    }

    [Fact]
    public async Task A_product_runs_low_with_any_of_its_variants_and_is_sold_out_with_all_of_them()
    {
        var admin = await api.CreateAdminClientAsync();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        await api.AddSweaterAsync(mediums: 0, larges: 0, name: $"None {suffix}");
        await api.AddSweaterAsync(mediums: 0, larges: 40, name: $"Some {suffix}");
        await api.AddSweaterAsync(mediums: 40, larges: 40, name: $"All {suffix}");

        var some = (await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={suffix}&stock=low", Ct)).GetProperty("items");
        var counts = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products/counts?search={suffix}", Ct);

        Assert.Equal((1, 1, 40), (
            Assert.Single(some.EnumerateArray()).GetProperty("lowVariantCount").GetInt32(),
            some[0].GetProperty("soldOutVariantCount").GetInt32(),
            some[0].GetProperty("stock").GetInt32()));
        Assert.Equal([$"None {suffix}"], await NamesAsync(admin, suffix, "stock=sold_out"));
        Assert.Equal([$"None {suffix}", $"Some {suffix}"], await NamesAsync(admin, suffix, "stock=restock"));
        Assert.Equal([$"All {suffix}"], await NamesAsync(admin, suffix, "stock=in_stock"));
        Assert.Equal((3, 1, 1), (
            counts.GetProperty("active").GetInt32(), counts.GetProperty("low").GetInt32(), counts.GetProperty("soldOut").GetInt32()));
    }

    [Theory]
    [InlineData("", "Low", "Plenty", "Sold out")]
    [InlineData("sort=name_desc", "Sold out", "Plenty", "Low")]
    [InlineData("sort=price", "Sold out", "Plenty", "Low")]
    [InlineData("sort=price_desc", "Low", "Plenty", "Sold out")]
    [InlineData("sort=stock_desc", "Plenty", "Low", "Sold out")]
    public async Task The_admin_list_sorts_by_any_column(string query, params string[] order)
    {
        var admin = await api.CreateAdminClientAsync();
        var (suffix, _, _, _) = await ThreeProductsAsync(admin);

        Assert.Equal(order.Select(name => $"{name} {suffix}"), await NamesAsync(admin, suffix, query));
    }

    [Fact]
    public async Task Products_are_archived_in_bulk_with_a_report_of_each()
    {
        var admin = await api.CreateAdminClientAsync();
        var first = await api.AddProductAsync();
        var second = await api.AddProductAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/products/bulk",
            new { ids = new[] { first, second, 999_999 }, action = "archive" }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await BodyOf(response);
        Assert.Equal(new[] { first, second }, result.GetProperty("succeeded").EnumerateArray().Select(id => id.GetInt32()));
        var failed = Assert.Single(result.GetProperty("failed").EnumerateArray());
        Assert.Equal((999_999, "NOT_FOUND"), (failed.GetProperty("id").GetInt32(), failed.GetProperty("code").GetString()));
        var store = api.Factory.CreateClient();
        Assert.Equal(HttpStatusCode.NotFound, (await store.GetAsync($"/api/products/{first}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await store.GetAsync($"/api/products/{second}", Ct)).StatusCode);
    }

    [Fact]
    public async Task A_deal_on_the_dearer_variant_shows_in_both_lists_and_is_ended_in_bulk()
    {
        var admin = await api.CreateAdminClientAsync();
        var name = $"Aran {Guid.NewGuid():N}";
        var sweater = await api.AddSweaterAsync(name: name);
        await SetDealAsync(admin, sweater.Id, null, (sweater.Large, 4200));

        var running = await OnDealAsync();
        await admin.PostAsJsonAsync("/api/admin/products/bulk", new { ids = new[] { sweater.Id }, action = "end_deal" }, Ct);

        // The medium is the cheapest and has no deal, so the lists strike no price
        Assert.Equal([(true, JsonValueKind.Null), (true, JsonValueKind.Null)], running);
        Assert.Equal([(false, JsonValueKind.Null), (false, JsonValueKind.Null)], await OnDealAsync());
        Assert.Equal([(4000, null), (4500, null)], PricesOf(await GetAsync(admin, sweater.Id)));

        async Task<List<(bool, JsonValueKind)>> OnDealAsync()
        {
            var lists = new[]
            {
                await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>($"/api/products?search={name}", Ct),
                await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={name}", Ct),
            };
            return lists.Select(list => Assert.Single(list.GetProperty("items").EnumerateArray()))
                .Select(p => (p.GetProperty("onDeal").GetBoolean(), p.GetProperty("compareAtPriceCents").ValueKind)).ToList();
        }
    }

    [Fact]
    public async Task Products_are_moved_to_another_category_in_bulk()
    {
        var admin = await api.CreateAdminClientAsync();
        var first = await api.AddProductAsync();
        var second = await api.AddProductAsync();
        int brushes;
        await using (var db = api.CreateContext())
        {
            var category = db.Categories.Add(new Category { Name = $"Brushes {Guid.NewGuid():N}"[..20], ImageKey = "seed/categories/paint.jpg" }).Entity;
            await db.SaveChangesAsync(Ct);
            brushes = category.Id;
        }

        var nowhere = await admin.PostAsJsonAsync("/api/admin/products/bulk", new { ids = new[] { first }, action = "move" }, Ct);
        await admin.PostAsJsonAsync("/api/admin/products/bulk", new { ids = new[] { first, second }, action = "move", categoryId = brushes }, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, nowhere.StatusCode);
        Assert.True((await BodyOf(nowhere)).GetProperty("errors").TryGetProperty("categoryId", out _));
        Assert.Equal(brushes, (await GetAsync(admin, first)).GetProperty("categoryId").GetInt32());
        Assert.Equal(brushes, (await GetAsync(admin, second)).GetProperty("categoryId").GetInt32());
    }

    // Added in this order: sold out at $5, three left at $15, plenty on a deal at $7.50 (from $10)
    private async Task<(string Suffix, int SoldOut, int Low, int Plenty)> ThreeProductsAsync(HttpClient admin)
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var soldOut = await api.AddProductAsync(priceCents: 500, stock: 0, name: $"Sold out {suffix}");
        var low = await api.AddProductAsync(priceCents: 1500, stock: 3, name: $"Low {suffix}");
        var plenty = await api.AddProductAsync(priceCents: 1000, stock: 20, name: $"Plenty {suffix}");
        var variantId = (await GetAsync(admin, plenty)).GetProperty("variants")[0].GetProperty("id").GetInt32();
        var deal = await SetDealAsync(admin, plenty, null, (variantId, 750));
        Assert.Equal(HttpStatusCode.OK, deal.StatusCode);
        return (suffix, soldOut, low, plenty);
    }

    private static async Task<List<string>> NamesAsync(HttpClient admin, string suffix, string query) =>
        NamesIn(await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products?search={suffix}&{query}", Ct));

    // What the console sends for a product without options
    private async Task<JsonNode> NewProductAsync(HttpClient admin, string name, int priceCents = 1000, int stock = 10)
    {
        int categoryId;
        await using (var db = api.CreateContext())
        {
            var category = await db.Categories.FirstOrDefaultAsync(Ct);
            if (category is null)
            {
                category = new Category { Name = "Test supplies", ImageKey = "seed/categories/paint.jpg" };
                db.Categories.Add(category);
                await db.SaveChangesAsync(Ct);
            }
            categoryId = category.Id;
        }

        return JsonSerializer.SerializeToNode(new
        {
            name,
            description = $"About {name}.",
            categoryId,
            variants = new[] { new { priceCents, stock } },
            photos = new[] { new { imageKey = await api.UploadImageAsync(admin) } },
        })!;
    }

    private async Task<int> CreateAsync(HttpClient admin, string name)
    {
        var response = await admin.PostAsJsonAsync("/api/admin/products", await NewProductAsync(admin, name), Ct);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await BodyOf(response)).GetProperty("id").GetInt32();
    }

    private static async Task<JsonElement> GetAsync(HttpClient admin, int id) =>
        await admin.GetFromJsonAsync<JsonElement>($"/api/admin/products/{id}", Ct);

    // The product as the admin opened it, with something changed: the form sends back what it was given
    private static JsonNode EditOf(JsonElement opened, Action<JsonNode> change)
    {
        var edit = JsonNode.Parse(opened.GetRawText())!;
        change(edit);
        return edit;
    }

    // Puts these variants on a deal: each one's price becomes its "was" price, unless it already has one
    private static async Task<HttpResponseMessage> SetDealAsync(
        HttpClient admin, int id, string? description, params (int VariantId, int PriceCents)[] prices) =>
        await admin.PutAsJsonAsync($"/api/admin/products/{id}", EditOf(await GetAsync(admin, id), p =>
        {
            p["dealDescription"] = description;
            foreach (var (variantId, priceCents) in prices)
            {
                var variant = p["variants"]!.AsArray().Single(v => (int)v!["id"]! == variantId)!;
                variant["compareAtPriceCents"] ??= variant["priceCents"]!.DeepClone();
                variant["priceCents"] = priceCents;
            }
        }), Ct);

    // Each variant's price, and its "was" price
    private static IEnumerable<(int Price, int? WasPrice)> PricesOf(JsonElement product) => product.GetProperty("variants").EnumerateArray().Select(v => (
        v.GetProperty("priceCents").GetInt32(),
        v.GetProperty("compareAtPriceCents").ValueKind == JsonValueKind.Null ? (int?)null : v.GetProperty("compareAtPriceCents").GetInt32()));

    // "M, Moss", or nothing for a product without options
    private static string PickOf(JsonElement variant) =>
        string.Join(", ", variant.GetProperty("values").EnumerateArray().Select(v => v.GetString()));

    // What's left of each variant now, by its values
    private static async Task<Dictionary<string, int>> StocksAsync(HttpClient admin, JsonElement product) =>
        (await GetAsync(admin, product.GetProperty("id").GetInt32())).GetProperty("variants").EnumerateArray()
            .ToDictionary(PickOf, v => v.GetProperty("stock").GetInt32());

    private static List<string> NamesIn(JsonElement page) =>
        page.GetProperty("items").EnumerateArray().Select(p => p.GetProperty("name").GetString()!).ToList();

    private static Task<JsonElement> BodyOf(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>(Ct);

    private static async Task<string?> CodeOf(HttpResponseMessage response) => (await BodyOf(response)).GetProperty("code").GetString();
}
