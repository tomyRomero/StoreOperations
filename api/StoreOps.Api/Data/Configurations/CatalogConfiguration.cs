using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Data.Configurations;

public class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> category)
    {
        category.Property(c => c.Name).HasMaxLength(50);
        category.Property(c => c.Line).HasMaxLength(120);
        category.Property(c => c.ImageKey).HasMaxLength(300).IsUnicode(false);
        category.Property(c => c.CreatedAtUtc).HasDefaultValueSql("SYSUTCDATETIME()");
        category.Property(c => c.RowVersion).IsRowVersion();

        // Case-insensitive through the database collation
        category.HasIndex(c => c.Name).IsUnique().HasDatabaseName("UX_Categories_Name");

        category.HasMany(c => c.Facts).WithOne().HasForeignKey(f => f.CategoryId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class CategoryFactConfiguration : IEntityTypeConfiguration<CategoryFact>
{
    public const int NameLength = 40;

    public void Configure(EntityTypeBuilder<CategoryFact> fact)
    {
        fact.HasKey(f => new { f.CategoryId, f.Name });
        fact.Property(f => f.Name).HasMaxLength(NameLength);
    }
}

public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> product)
    {
        product.Property(p => p.Name).HasMaxLength(120);
        product.Property(p => p.Summary).HasMaxLength(120);
        product.Property(p => p.Description).HasMaxLength(2000);
        product.Property(p => p.DealDescription).HasMaxLength(200);
        product.Property(p => p.CreatedAtUtc).HasDefaultValueSql("SYSUTCDATETIME()");
        product.Property(p => p.UpdatedAtUtc).HasDefaultValueSql("SYSUTCDATETIME()");
        product.Property(p => p.RowVersion).IsRowVersion();

        // Restrict: SQL Server refuses to delete a category that still has products
        product.HasOne(p => p.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(p => p.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        // No two live products share a name (this also stops double-submitted forms).
        // Archived products free their name for reuse.
        product.HasIndex(p => p.Name)
            .IsUnique()
            .HasFilter("[ArchivedAtUtc] IS NULL")
            .HasDatabaseName("UX_Products_Name_Active");

        // Everything that makes up a product goes with it. What has been sold can't: its order lines hold on
        // to their variants.
        product.HasMany(p => p.Variants).WithOne(v => v.Product).HasForeignKey(v => v.ProductId).OnDelete(DeleteBehavior.Cascade);
        product.HasMany(p => p.Options).WithOne().HasForeignKey(o => o.ProductId).OnDelete(DeleteBehavior.Cascade);
        product.HasMany(p => p.Photos).WithOne().HasForeignKey(f => f.ProductId).OnDelete(DeleteBehavior.Cascade);
        product.HasMany(p => p.Facts).WithOne().HasForeignKey(f => f.ProductId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class ProductVariantConfiguration : IEntityTypeConfiguration<ProductVariant>
{
    // Three values of 40 characters and the ", " between them
    public const int NameLength = 3 * 40 + 2 * 2;

    public void Configure(EntityTypeBuilder<ProductVariant> variant)
    {
        variant.Property(v => v.Name).HasMaxLength(NameLength);
        variant.Property(v => v.Code).HasMaxLength(40);
        variant.Property(v => v.ImageKey).HasMaxLength(300).IsUnicode(false);
        // An edit that started before an order took stock
        variant.Property(v => v.RowVersion).IsRowVersion();

        variant.HasMany(v => v.Values).WithOne().HasForeignKey(v => v.VariantId).OnDelete(DeleteBehavior.Cascade);

        // No combination twice, and no second variant on a product without options, whose one name is empty
        variant.HasIndex(v => new { v.ProductId, v.Name })
            .IsUnique()
            .HasFilter("[ArchivedAtUtc] IS NULL")
            .HasDatabaseName("UX_ProductVariants_ProductId_Name_Active");
        variant.HasIndex(v => v.Code)
            .IsUnique()
            .HasFilter("[Code] IS NOT NULL AND [ArchivedAtUtc] IS NULL")
            .HasDatabaseName("UX_ProductVariants_Code_Active");

        variant.ToTable(t =>
        {
            t.HasCheckConstraint("CK_ProductVariants_PriceCents", "[PriceCents] > 0");
            // The database backstop for "stock never goes negative"
            t.HasCheckConstraint("CK_ProductVariants_Stock", "[Stock] >= 0");
            // A deal must be cheaper than the price it is compared with
            t.HasCheckConstraint("CK_ProductVariants_CompareAtPrice",
                "[CompareAtPriceCents] IS NULL OR [CompareAtPriceCents] > [PriceCents]");
        });
    }
}

public class ProductOptionConfiguration : IEntityTypeConfiguration<ProductOption>
{
    public void Configure(EntityTypeBuilder<ProductOption> option)
    {
        option.Property(o => o.Name).HasMaxLength(40);
        option.HasMany(o => o.Values).WithOne().HasForeignKey(v => v.OptionId).OnDelete(DeleteBehavior.Cascade);
        option.HasIndex(o => new { o.ProductId, o.Name }).IsUnique().HasDatabaseName("UX_ProductOptions_ProductId_Name");
    }
}

public class ProductOptionValueConfiguration : IEntityTypeConfiguration<ProductOptionValue>
{
    public void Configure(EntityTypeBuilder<ProductOptionValue> value)
    {
        value.Property(v => v.Name).HasMaxLength(40);
        value.Property(v => v.Swatch).HasMaxLength(7).IsUnicode(false);
        value.HasIndex(v => new { v.OptionId, v.Name }).IsUnique().HasDatabaseName("UX_ProductOptionValues_OptionId_Name");

        value.ToTable(t => t.HasCheckConstraint("CK_ProductOptionValues_Swatch",
            "[Swatch] IS NULL OR [Swatch] LIKE '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'"));
    }
}

public class ProductVariantValueConfiguration : IEntityTypeConfiguration<ProductVariantValue>
{
    public void Configure(EntityTypeBuilder<ProductVariantValue> value)
    {
        // The key gives a variant one value for each option; the foreign key makes it one of that option's own
        value.HasKey(v => new { v.VariantId, v.OptionId });
        // Restrict: the rows already go with their variant, and SQL Server allows only one cascade path to a
        // table. It also stops a value from going while a variant still has it.
        value.HasOne(v => v.Value)
            .WithMany()
            .HasForeignKey(v => new { v.OptionId, v.ValueId })
            .HasPrincipalKey(v => new { v.OptionId, v.Id })
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductPhotoConfiguration : IEntityTypeConfiguration<ProductPhoto>
{
    public void Configure(EntityTypeBuilder<ProductPhoto> photo)
    {
        photo.Property(p => p.ImageKey).HasMaxLength(300).IsUnicode(false);
        photo.Property(p => p.AltText).HasMaxLength(200);
        photo.Property(p => p.Light).HasMaxLength(7).IsUnicode(false);

        photo.ToTable(t => t.HasCheckConstraint("CK_ProductPhotos_Light",
            "[Light] IS NULL OR [Light] LIKE '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'"));
    }
}

public class ProductFactConfiguration : IEntityTypeConfiguration<ProductFact>
{
    public void Configure(EntityTypeBuilder<ProductFact> fact)
    {
        fact.HasKey(f => new { f.ProductId, f.Name });
        fact.Property(f => f.Name).HasMaxLength(40);
        fact.Property(f => f.Value).HasMaxLength(80);
    }
}
