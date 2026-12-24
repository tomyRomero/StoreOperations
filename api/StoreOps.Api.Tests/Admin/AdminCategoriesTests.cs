using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Domain;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Admin;

public class AdminCategoriesTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Admins_can_create_a_category_and_the_store_shows_it()
    {
        var admin = await api.CreateAdminClientAsync();
        var imageKey = await api.UploadImageAsync(admin);

        var response = await admin.PostAsJsonAsync("/api/admin/categories",
            new { name = "Pastels", imageKey, facts = new[] { "Texture", "Contents" } }, Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var category = await BodyOf(response);
        Assert.Equal("Pastels", category.GetProperty("name").GetString());
        Assert.Equal($"/api/images/{imageKey}", category.GetProperty("imageUrl").GetString());
        Assert.Equal(["Texture", "Contents"], FactsOf(category));
        Assert.Equal(0, category.GetProperty("productCount").GetInt32());
        Assert.True(category.GetProperty("canDelete").GetBoolean());
        Assert.Equal($"/api/admin/categories/{category.GetProperty("id").GetInt32()}", response.Headers.Location?.AbsolutePath);

        var store = await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>("/api/categories", Ct);
        Assert.Contains(store.EnumerateArray(), c => c.GetProperty("name").GetString() == "Pastels");
    }

    [Fact]
    public async Task Each_change_is_recorded_with_the_admin_who_made_it()
    {
        var admin = await api.CreateAdminClientAsync();
        var adminId = (await admin.GetFromJsonAsync<JsonElement>("/api/auth/me", Ct)).GetProperty("id").GetInt32();
        var id = await CreateAsync(admin, "Charcoal");

        await admin.PutAsJsonAsync($"/api/admin/categories/{id}",
            new { name = "Charcoal & Graphite", imageKey = await api.UploadImageAsync(admin), rowVersion = await VersionOfAsync(admin, id) }, Ct);
        await admin.DeleteAsync($"/api/admin/categories/{id}", Ct);

        await using var db = api.CreateContext();
        var entries = await db.ActivityLog
            .Where(e => e.EntityType == ActivityEntity.Category && e.EntityId == id)
            .OrderBy(e => e.Id)
            .ToListAsync(Ct);
        Assert.Equal(
            [ActivityAction.CategoryCreated, ActivityAction.CategoryUpdated, ActivityAction.CategoryDeleted],
            entries.Select(e => e.Action));
        Assert.All(entries, e => Assert.Equal(adminId, e.ActorUserId));
        Assert.Contains("\"previousName\":\"Charcoal\"", entries[1].DetailsJson);
    }

    [Fact]
    public async Task A_name_that_is_taken_in_any_letter_case_is_refused()
    {
        var admin = await api.CreateAdminClientAsync();
        await CreateAsync(admin, "Markers");

        var response = await admin.PostAsJsonAsync("/api/admin/categories",
            new { name = "  markers ", imageKey = await api.UploadImageAsync(admin) }, Ct);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("CATEGORY_EXISTS", (await BodyOf(response)).GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("images/0123456789abcdef0123456789abcdef.jpg")]
    [InlineData("https://example.test/photo.jpg")]
    public async Task An_image_that_was_never_uploaded_is_refused(string imageKey)
    {
        var admin = await api.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name = $"Inks {Guid.NewGuid():N}"[..20], imageKey }, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await BodyOf(response)).GetProperty("errors").TryGetProperty("imageKey", out _));
    }

    [Theory]
    [InlineData("material")]
    [InlineData("Size: waist")]
    public async Task A_fact_listed_twice_or_with_a_colon_in_it_is_refused(string second)
    {
        var admin = await api.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/categories",
            new { name = "Aprons", imageKey = await api.UploadImageAsync(admin), facts = new[] { "Material", second } }, Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await BodyOf(response)).GetProperty("errors").TryGetProperty("facts[1]", out _));
    }

    [Fact]
    public async Task The_store_counts_the_products_behind_each_filter_of_a_category()
    {
        var admin = await api.CreateAdminClientAsync();
        var id = await CreateAsync(admin, "Knitwear", "Material", "Fit", "Length", "Care");
        await using (var db = api.CreateContext())
        {
            db.Products.AddRange(
                Knitwear(["S", "M"], ("Fit", "Loose"), ("Material", "Wool"), ("Length", "28 in"), ("Season", "Winter")),
                Knitwear(["M", "L"], ("Fit", "Loose"), ("Material", "Cotton"), ("Length", "9.5 in")));
            await db.SaveChangesAsync(Ct);
        }

        var store = api.Factory.CreateClient();
        var knitwear = await store.GetFromJsonAsync<JsonElement>($"/api/products/filters?categoryId={id}", Ct);
        var everything = await store.GetFromJsonAsync<JsonElement>("/api/products/filters", Ct);

        // Sizes in the products' order and facts in the category's, without one it doesn't ask for or nobody filled in
        Assert.Equal(["Size: S 1, M 2, L 1"], Told(knitwear, "options"));
        Assert.Equal(["Material: Cotton 1, Wool 1", "Fit: Loose 2", "Length: 9.5 in 1, 28 in 1"], Told(knitwear, "facts"));
        Assert.Empty(Told(everything, "facts"));

        Product Knitwear(string[] sizes, params (string Name, string Value)[] facts) => new()
        {
            CategoryId = id,
            Name = $"Sweater {Guid.NewGuid():N}",
            Description = "Knitted for a test.",
            Variants = [new ProductVariant { PriceCents = 4000 }],
            Options = [new ProductOption { Name = "Size", Values = sizes.Select((s, i) => new ProductOptionValue { Name = s, Position = i }).ToList() }],
            Facts = facts.Select((f, i) => new ProductFact { Name = f.Name, Value = f.Value, Position = i }).ToList(),
        };

        static IEnumerable<string> Told(JsonElement filters, string kind) => filters.GetProperty(kind).EnumerateArray()
            .Select(f => $"{f.GetProperty("name").GetString()}: " + string.Join(", ", f.GetProperty("values").EnumerateArray()
                .Select(v => $"{v.GetProperty("name").GetString()} {v.GetProperty("count").GetInt32()}")));
    }

    [Fact]
    public async Task Admins_can_rename_a_category_and_keep_its_image()
    {
        var admin = await api.CreateAdminClientAsync();
        var imageKey = await api.UploadImageAsync(admin);
        var created = await BodyOf(await admin.PostAsJsonAsync("/api/admin/categories",
            new { name = "Easels", imageKey, facts = new[] { "Material", "Height", "Folds" } }, Ct));
        var id = created.GetProperty("id").GetInt32();

        var response = await admin.PutAsJsonAsync($"/api/admin/categories/{id}",
            new { name = "Easels & Stands", imageKey, facts = new[] { "Folds", "material" }, rowVersion = created.GetProperty("rowVersion") }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var renamed = await BodyOf(response);
        Assert.Equal("Easels & Stands", renamed.GetProperty("name").GetString());
        Assert.Equal(["Folds", "material"], FactsOf(renamed));
    }

    [Fact]
    public async Task An_edit_from_an_older_copy_is_refused_and_changes_nothing()
    {
        var admin = await api.CreateAdminClientAsync();
        var imageKey = await api.UploadImageAsync(admin);
        var id = await CreateAsync(admin, "Canvas", "Weave");
        var rowVersion = await VersionOfAsync(admin, id);

        // The first changes only the facts, which are rows of their own
        var first = await admin.PutAsJsonAsync($"/api/admin/categories/{id}", new { name = "Canvas", imageKey, facts = new[] { "Weight" }, rowVersion }, Ct);
        var second = await admin.PutAsJsonAsync($"/api/admin/categories/{id}", new { name = "Linen", imageKey, facts = new[] { "Weave" }, rowVersion }, Ct);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("EDIT_CONFLICT", (await BodyOf(second)).GetProperty("code").GetString());
        var kept = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/categories/{id}", Ct);
        Assert.Equal("Canvas", kept.GetProperty("name").GetString());
        Assert.Equal(["Weight"], FactsOf(kept));
    }

    [Fact]
    public async Task Only_a_category_without_any_products_can_be_deleted()
    {
        var admin = await api.CreateAdminClientAsync();
        var inUse = await CreateAsync(admin, "Varnish");
        var empty = await CreateAsync(admin, "Palettes");
        await using (var db = api.CreateContext())
        {
            // Even an archived product keeps its category, so old orders still make sense
            db.Products.Add(new Product
            {
                CategoryId = inUse,
                Name = $"Old varnish {Guid.NewGuid():N}",
                Description = "Retired.",
                Variants = [new ProductVariant { PriceCents = 500 }],
                ArchivedAtUtc = DateTime.UtcNow,
            });
            await db.SaveChangesAsync(Ct);
        }

        var refused = await admin.DeleteAsync($"/api/admin/categories/{inUse}", Ct);
        var deleted = await admin.DeleteAsync($"/api/admin/categories/{empty}", Ct);

        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("CATEGORY_IN_USE", (await BodyOf(refused)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/admin/categories/{empty}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Unknown_categories_are_not_found()
    {
        var admin = await api.CreateAdminClientAsync();
        var imageKey = await api.UploadImageAsync(admin);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/admin/categories/999999", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/api/admin/categories/999999", new { name = "Nothing", imageKey, rowVersion = new byte[8] }, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync("/api/admin/categories/999999", Ct)).StatusCode);
    }

    private async Task<int> CreateAsync(HttpClient admin, string name, params string[] facts)
    {
        var response = await admin.PostAsJsonAsync("/api/admin/categories", new { name, imageKey = await api.UploadImageAsync(admin), facts }, Ct);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await BodyOf(response)).GetProperty("id").GetInt32();
    }

    private static async Task<string?> VersionOfAsync(HttpClient admin, int id) =>
        (await admin.GetFromJsonAsync<JsonElement>($"/api/admin/categories/{id}", Ct)).GetProperty("rowVersion").GetString();

    private static IEnumerable<string?> FactsOf(JsonElement category) => category.GetProperty("facts").EnumerateArray().Select(f => f.GetString());

    private static Task<JsonElement> BodyOf(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>(Ct);
}
