using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Catalog;

// Reads the demo store (40 products in 6 categories, 6 on a deal), built once for this class
public class CatalogTests(ApiFixture api) : IClassFixture<ApiFixture>, IAsyncLifetime
{
    private readonly HttpClient _client = api.Factory.CreateClient();

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.SeedDemoStoreAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Categories_are_listed_by_name_with_their_image()
    {
        var categories = await GetAsync("/api/categories");

        Assert.Equal(
            ["Beauty", "Fashion", "Kitchen", "Living", "Play", "Tech"],
            categories.EnumerateArray().Select(c => c.GetProperty("name").GetString()));
        Assert.StartsWith("/api/images/seed/products/perfume-", categories[0].GetProperty("imageUrl").GetString());
    }

    [Fact]
    public async Task A_category_counts_what_the_store_sells_in_it_and_tells_the_lowest_price()
    {
        await using (var db = api.CreateContext())
        {
            // Neither an archived product nor a variant that has left its product counts
            var kitchen = await db.Categories.SingleAsync(c => c.Name == "Kitchen", Ct);
            db.Products.Add(new Product
            {
                Category = kitchen,
                Name = "Retired whisk",
                Description = "No longer sold.",
                Variants = [new ProductVariant { PriceCents = 100 }],
                ArchivedAtUtc = DateTime.UtcNow,
            });
            var mug = await db.Products.SingleAsync(p => p.Name == "Dipped mug", Ct);
            mug.Variants.Add(new ProductVariant { Name = "Gone", PriceCents = 200, ArchivedAtUtc = DateTime.UtcNow });
            db.Categories.Add(new Category { Name = "Garden", ImageKey = "seed/products/vase.webp" });
            await db.SaveChangesAsync(Ct);
        }

        var categories = (await GetAsync("/api/categories")).EnumerateArray().ToDictionary(c => c.GetProperty("name").GetString()!);
        await using (var db = api.CreateContext())
            await db.Categories.Where(c => c.Name == "Garden").ExecuteDeleteAsync(Ct);

        Assert.Equal(7, categories["Kitchen"].GetProperty("productCount").GetInt32());
        Assert.Equal(2200, categories["Kitchen"].GetProperty("fromPriceCents").GetInt32());
        Assert.Equal(0, categories["Garden"].GetProperty("productCount").GetInt32());
        Assert.Equal(JsonValueKind.Null, categories["Garden"].GetProperty("fromPriceCents").ValueKind);
    }

    [Fact]
    public async Task Price_steps_split_the_products_and_count_what_the_list_shows_under_them()
    {
        var categories = (await GetAsync("/api/categories")).EnumerateArray()
            .ToDictionary(c => c.GetProperty("name").GetString()!, c => c.GetProperty("id").GetInt32());

        var all = StepsIn(await GetAsync("/api/products/filters"));
        var tech = StepsIn(await GetAsync($"/api/products/filters?categoryId={categories["Tech"]}"));
        var beauty = StepsIn(await GetAsync($"/api/products/filters?categoryId={categories["Beauty"]}"));

        Assert.Equal([(5000, 14), (10000, 24), (20000, 31)], all);
        // Two of its seven cost under $100, one more $139, and all but one less than $500
        Assert.Equal([(10000, 2), (20000, 3), (50000, 6)], tech);
        // Everything there starts between $24 and $48, with no round price in between
        Assert.Empty(beauty);
        foreach (var (maxCents, count) in all)
            Assert.Equal(count, (await GetAsync($"/api/products?maxPriceCents={maxCents}")).GetProperty("totalCount").GetInt32());

        static List<(int, int)> StepsIn(JsonElement filters) => filters.GetProperty("prices").EnumerateArray()
            .Select(p => (p.GetProperty("maxCents").GetInt32(), p.GetProperty("count").GetInt32())).ToList();
    }

    [Fact]
    public async Task Products_come_newest_first_in_pages_that_never_overlap()
    {
        var pages = new List<JsonElement>();
        for (var page = 1; page <= 5; page++)
            pages.Add(await GetAsync($"/api/products?pageSize=8&page={page}"));

        Assert.Equal(40, pages[0].GetProperty("totalCount").GetInt32());
        Assert.Equal(5, pages[0].GetProperty("totalPages").GetInt32());
        Assert.Equal("Trail flask", NamesIn(pages[0])[0]);
        Assert.Equal(40, pages.SelectMany(NamesIn).Distinct().Count());
    }

    [Theory]
    [InlineData("cheapest", "Dipped mug")]
    [InlineData("priciest", "Field camera")]
    [InlineData("oldest", "Iron skillet")]
    public async Task Products_can_be_sorted(string sort, string first)
    {
        var page = await GetAsync($"/api/products?sort={sort}");

        Assert.Equal(first, NamesIn(page)[0]);
    }

    [Fact]
    public async Task Products_can_be_filtered_by_one_or_more_categories()
    {
        var categories = (await GetAsync("/api/categories")).EnumerateArray()
            .ToDictionary(c => c.GetProperty("name").GetString()!, c => c.GetProperty("id").GetInt32());

        var page = await GetAsync($"/api/products?categoryId={categories["Kitchen"]}&categoryId={categories["Beauty"]}");

        Assert.Equal(13, page.GetProperty("totalCount").GetInt32());
        Assert.All(page.GetProperty("items").EnumerateArray(),
            p => Assert.Contains(p.GetProperty("categoryName").GetString(), new[] { "Kitchen", "Beauty" }));
    }

    [Fact]
    public async Task Search_matches_product_names_and_category_names()
    {
        // "Kettlebell" matches by name; everything else only through its category
        Assert.Equal(new[] { "Kettlebell", "Pour kettle" }, NamesIn(await GetAsync("/api/products?search=kettle")).Order());
        Assert.Equal(
            new[] { "Dipped mug", "Iron skillet", "Oak serving board", "Pour kettle", "Round casserole", "Walnut pepper mill", "Water carafe" },
            NamesIn(await GetAsync("/api/products?search=kitchen")).Order());
    }

    [Fact]
    public async Task Deals_can_be_listed_on_their_own()
    {
        var page = await GetAsync("/api/products?onDeal=true");

        Assert.Equal(
            new[] { "Acetate sunglasses", "Cruiser board", "Hearth speaker", "Pocket speaker", "Pour kettle", "Round casserole" },
            NamesIn(page).Order());
        var kettle = page.GetProperty("items").EnumerateArray().Single(p => p.GetProperty("name").GetString() == "Pour kettle");
        Assert.Equal(7400, kettle.GetProperty("priceCents").GetInt32());
        Assert.Equal(9500, kettle.GetProperty("compareAtPriceCents").GetInt32());
    }

    [Fact]
    public async Task Sold_out_products_can_be_left_out()
    {
        var all = await GetAsync("/api/products?pageSize=50");
        var inStock = await GetAsync("/api/products?inStock=true&pageSize=50");

        Assert.Contains("Iron skillet", NamesIn(all));
        Assert.DoesNotContain("Iron skillet", NamesIn(inStock));
        Assert.Equal(38, inStock.GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task Products_can_be_filtered_by_price_including_both_ends()
    {
        var page = await GetAsync("/api/products?minPriceCents=2200&maxPriceCents=3400");

        Assert.Equal(
            new[] { "Dipped mug", "Fig hand wash", "Olive soap and dish", "Soft matte lipstick", "Stacking rings", "Trail flask" },
            NamesIn(page).Order());
        Assert.Equal(new[] { "Dipped mug" }, NamesIn(await GetAsync("/api/products?maxPriceCents=2200")));
    }

    [Fact]
    public async Task A_product_has_everything_its_page_shows()
    {
        var product = await GetAsync($"/api/products/{await IdOfAsync("Three quiet novels")}");

        Assert.Equal("Three quiet novels", product.GetProperty("name").GetString());
        Assert.StartsWith("Around three hundred pages each", product.GetProperty("description").GetString());
        Assert.Equal(5400, product.GetProperty("priceCents").GetInt32());
        Assert.Equal(JsonValueKind.Null, product.GetProperty("compareAtPriceCents").ValueKind);
        Assert.Equal(12, product.GetProperty("stock").GetInt32());
        Assert.Equal("Play", product.GetProperty("categoryName").GetString());
        Assert.StartsWith("/api/images/seed/products/novels-", product.GetProperty("imageUrl").GetString());
        // The first photo's light is the card's, and each photo says for itself whether it's cut out
        Assert.Equal("#8B6CFF", product.GetProperty("light").GetString());
        Assert.True(product.GetProperty("isCutOut").GetBoolean());
        Assert.Equal([true, false, false], product.GetProperty("photos").EnumerateArray().Select(p => p.GetProperty("isCutOut").GetBoolean()));
        // Without options there's one variant, ready for the bag
        Assert.Equal(
            Assert.Single(product.GetProperty("variants").EnumerateArray()).GetProperty("id").GetInt32(),
            product.GetProperty("variantId").GetInt32());
    }

    [Fact]
    public async Task A_product_with_options_has_them_on_its_card_and_each_variant_on_its_page()
    {
        var card = (await GetAsync("/api/products?search=lounge")).GetProperty("items")[0];
        var page = await GetAsync($"/api/products/{card.GetProperty("id").GetInt32()}");

        foreach (var answer in new[] { card, page })
        {
            var color = Assert.Single(answer.GetProperty("options").EnumerateArray());
            Assert.Equal("Color", color.GetProperty("name").GetString());
            Assert.Equal(["#C98D25", "#2F5A44", "#A84F33"], color.GetProperty("values").EnumerateArray().Select(v => v.GetProperty("swatch").GetString()));
            Assert.Equal(6, answer.GetProperty("stock").GetInt32());
            Assert.Equal(JsonValueKind.Null, answer.GetProperty("variantId").ValueKind);
        }
        Assert.Equal(
            [("Ochre", 2), ("Forest", 2), ("Clay", 2)],
            page.GetProperty("variants").EnumerateArray().Select(v => (v.GetProperty("values")[0].GetString()!, v.GetProperty("stock").GetInt32())));
    }

    [Fact]
    public async Task Archived_and_unknown_products_are_not_in_the_store()
    {
        int archivedId;
        await using (var db = api.CreateContext())
        {
            var product = new Product
            {
                CategoryId = await db.Categories.Where(c => c.Name == "Play").Select(c => c.Id).SingleAsync(Ct),
                Name = "Retired yo-yo",
                Description = "No longer sold.",
                Variants = [new ProductVariant { PriceCents = 999, Stock = 5 }],
                ArchivedAtUtc = DateTime.UtcNow,
            };
            db.Products.Add(product);
            await db.SaveChangesAsync(Ct);
            archivedId = product.Id;
        }

        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/products/{archivedId}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/products/999999", Ct)).StatusCode);
        Assert.Equal(0, (await GetAsync("/api/products?search=yo-yo")).GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task Related_products_come_from_the_same_category_newest_first()
    {
        var related = await GetAsync($"/api/products/{await IdOfAsync("Trail flask")}/related");

        Assert.Equal(
            new[] { "Cruiser board", "Walnut chess set", "Three quiet novels", "Stacking rings" },
            related.EnumerateArray().Select(p => p.GetProperty("name").GetString()));
    }

    [Theory]
    [InlineData("page=0", "page")]
    [InlineData("pageSize=51", "pageSize")]
    [InlineData("sort=random", "sort")]
    [InlineData("minPriceCents=-1", "minPriceCents")]
    [InlineData("option=Oat", "option")]
    public async Task Bad_list_options_are_field_errors(string queryString, string field)
    {
        var response = await _client.GetAsync($"/api/products?{queryString}", Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await response.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("errors");
        Assert.True(errors.TryGetProperty(field, out _), $"no error for {field}: {errors}");
    }

    private async Task<JsonElement> GetAsync(string url)
    {
        var response = await _client.GetAsync(url, Ct);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
    }

    private static List<string> NamesIn(JsonElement page) =>
        page.GetProperty("items").EnumerateArray().Select(p => p.GetProperty("name").GetString()!).ToList();

    private async Task<int> IdOfAsync(string name)
    {
        await using var db = api.CreateContext();
        return await db.Products.Where(p => p.Name == name).Select(p => p.Id).SingleAsync(Ct);
    }
}
