using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StoreOps.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddProductVariants : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CartItems_Products_ProductId",
                table: "CartItems");

            migrationBuilder.DropForeignKey(
                name: "FK_CheckoutLines_Products_ProductId",
                table: "CheckoutLines");

            migrationBuilder.DropForeignKey(
                name: "FK_OrderLines_Products_ProductId",
                table: "OrderLines");

            migrationBuilder.RenameColumn(
                name: "ProductId",
                table: "OrderLines",
                newName: "VariantId");

            migrationBuilder.RenameIndex(
                name: "IX_OrderLines_ProductId",
                table: "OrderLines",
                newName: "IX_OrderLines_VariantId");

            migrationBuilder.RenameColumn(
                name: "ProductId",
                table: "CheckoutLines",
                newName: "VariantId");

            migrationBuilder.RenameIndex(
                name: "IX_CheckoutLines_ProductId",
                table: "CheckoutLines",
                newName: "IX_CheckoutLines_VariantId");

            migrationBuilder.RenameColumn(
                name: "ProductId",
                table: "CartItems",
                newName: "VariantId");

            migrationBuilder.RenameIndex(
                name: "IX_CartItems_ProductId",
                table: "CartItems",
                newName: "IX_CartItems_VariantId");

            migrationBuilder.AddColumn<string>(
                name: "Summary",
                table: "Products",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "VariantName",
                table: "OrderLines",
                type: "nvarchar(124)",
                maxLength: 124,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "VariantName",
                table: "CheckoutLines",
                type: "nvarchar(124)",
                maxLength: 124,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "CategoryFacts",
                columns: table => new
                {
                    CategoryId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CategoryFacts", x => new { x.CategoryId, x.Name });
                    table.ForeignKey(
                        name: "FK_CategoryFacts_Categories_CategoryId",
                        column: x => x.CategoryId,
                        principalTable: "Categories",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductFacts",
                columns: table => new
                {
                    ProductId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Value = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductFacts", x => new { x.ProductId, x.Name });
                    table.ForeignKey(
                        name: "FK_ProductFacts_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductOptions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProductId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductOptions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProductOptions_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductPhotos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProductId = table.Column<int>(type: "int", nullable: false),
                    ImageKey = table.Column<string>(type: "varchar(300)", unicode: false, maxLength: 300, nullable: false),
                    AltText = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductPhotos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProductPhotos_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductVariants",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProductId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(124)", maxLength: 124, nullable: false),
                    Code = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    PriceCents = table.Column<int>(type: "int", nullable: false),
                    CompareAtPriceCents = table.Column<int>(type: "int", nullable: true),
                    Stock = table.Column<int>(type: "int", nullable: false),
                    ImageKey = table.Column<string>(type: "varchar(300)", unicode: false, maxLength: 300, nullable: true),
                    Position = table.Column<int>(type: "int", nullable: false),
                    ArchivedAtUtc = table.Column<DateTime>(type: "datetime2(3)", precision: 3, nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductVariants", x => x.Id);
                    table.CheckConstraint("CK_ProductVariants_CompareAtPrice", "[CompareAtPriceCents] IS NULL OR [CompareAtPriceCents] > [PriceCents]");
                    table.CheckConstraint("CK_ProductVariants_PriceCents", "[PriceCents] > 0");
                    table.CheckConstraint("CK_ProductVariants_Stock", "[Stock] >= 0");
                    table.ForeignKey(
                        name: "FK_ProductVariants_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductOptionValues",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    OptionId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Swatch = table.Column<string>(type: "varchar(7)", unicode: false, maxLength: 7, nullable: true),
                    Position = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductOptionValues", x => x.Id);
                    table.UniqueConstraint("AK_ProductOptionValues_OptionId_Id", x => new { x.OptionId, x.Id });
                    table.CheckConstraint("CK_ProductOptionValues_Swatch", "[Swatch] IS NULL OR [Swatch] LIKE '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'");
                    table.ForeignKey(
                        name: "FK_ProductOptionValues_ProductOptions_OptionId",
                        column: x => x.OptionId,
                        principalTable: "ProductOptions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ProductVariantValues",
                columns: table => new
                {
                    VariantId = table.Column<int>(type: "int", nullable: false),
                    OptionId = table.Column<int>(type: "int", nullable: false),
                    ValueId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductVariantValues", x => new { x.VariantId, x.OptionId });
                    table.ForeignKey(
                        name: "FK_ProductVariantValues_ProductOptionValues_OptionId_ValueId",
                        columns: x => new { x.OptionId, x.ValueId },
                        principalTable: "ProductOptionValues",
                        principalColumns: new[] { "OptionId", "Id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ProductVariantValues_ProductVariants_VariantId",
                        column: x => x.VariantId,
                        principalTable: "ProductVariants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "UX_ProductOptions_ProductId_Name",
                table: "ProductOptions",
                columns: new[] { "ProductId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_ProductOptionValues_OptionId_Name",
                table: "ProductOptionValues",
                columns: new[] { "OptionId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ProductPhotos_ProductId",
                table: "ProductPhotos",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "UX_ProductVariants_Code_Active",
                table: "ProductVariants",
                column: "Code",
                unique: true,
                filter: "[Code] IS NOT NULL AND [ArchivedAtUtc] IS NULL");

            migrationBuilder.CreateIndex(
                name: "UX_ProductVariants_ProductId_Name_Active",
                table: "ProductVariants",
                columns: new[] { "ProductId", "Name" },
                unique: true,
                filter: "[ArchivedAtUtc] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_ProductVariantValues_OptionId_ValueId",
                table: "ProductVariantValues",
                columns: new[] { "OptionId", "ValueId" });

            // Each product becomes its one variant, with the product's own id: the lines of every bag, quote and
            // order keep the number they have and now find the variant by it
            migrationBuilder.Sql("""
                SET IDENTITY_INSERT [ProductVariants] ON;
                INSERT INTO [ProductVariants] ([Id], [ProductId], [Name], [PriceCents], [CompareAtPriceCents], [Stock], [Position])
                SELECT [Id], [Id], N'', [PriceCents], [CompareAtPriceCents], [Stock], 0 FROM [Products];
                SET IDENTITY_INSERT [ProductVariants] OFF;

                INSERT INTO [ProductPhotos] ([ProductId], [ImageKey], [Position])
                SELECT [Id], [ImageKey], 0 FROM [Products];
                """);

            migrationBuilder.DropCheckConstraint(
                name: "CK_Products_CompareAtPrice",
                table: "Products");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Products_DealDescription",
                table: "Products");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Products_PriceCents",
                table: "Products");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Products_Stock",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CompareAtPriceCents",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "ImageKey",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "PriceCents",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "Stock",
                table: "Products");

            migrationBuilder.AddForeignKey(
                name: "FK_CartItems_ProductVariants_VariantId",
                table: "CartItems",
                column: "VariantId",
                principalTable: "ProductVariants",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CheckoutLines_ProductVariants_VariantId",
                table: "CheckoutLines",
                column: "VariantId",
                principalTable: "ProductVariants",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderLines_ProductVariants_VariantId",
                table: "OrderLines",
                column: "VariantId",
                principalTable: "ProductVariants",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CartItems_ProductVariants_VariantId",
                table: "CartItems");

            migrationBuilder.DropForeignKey(
                name: "FK_CheckoutLines_ProductVariants_VariantId",
                table: "CheckoutLines");

            migrationBuilder.DropForeignKey(
                name: "FK_OrderLines_ProductVariants_VariantId",
                table: "OrderLines");

            migrationBuilder.AddColumn<int>(
                name: "CompareAtPriceCents",
                table: "Products",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImageKey",
                table: "Products",
                type: "varchar(300)",
                unicode: false,
                maxLength: 300,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "PriceCents",
                table: "Products",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Stock",
                table: "Products",
                type: "int",
                nullable: false,
                defaultValue: 0);

            // A product gets back what its first variant has; the stock of its others is lost. This fails, and
            // changes nothing, once a bag, a quote or an order holds two variants of one product: the old tables
            // have one line for a product.
            migrationBuilder.Sql("""
                UPDATE p
                SET [PriceCents] = v.[PriceCents], [CompareAtPriceCents] = v.[CompareAtPriceCents], [Stock] = v.[Stock],
                    [ImageKey] = f.[ImageKey], [DealDescription] = IIF(v.[CompareAtPriceCents] IS NULL, NULL, p.[DealDescription])
                FROM [Products] p
                CROSS APPLY (SELECT TOP 1 * FROM [ProductVariants] WHERE [ProductId] = p.[Id] AND [ArchivedAtUtc] IS NULL ORDER BY [Position]) v
                CROSS APPLY (SELECT TOP 1 * FROM [ProductPhotos] WHERE [ProductId] = p.[Id] ORDER BY [Position]) f;

                UPDATE l SET [VariantId] = v.[ProductId] FROM [CartItems] l JOIN [ProductVariants] v ON v.[Id] = l.[VariantId];
                UPDATE l SET [VariantId] = v.[ProductId] FROM [CheckoutLines] l JOIN [ProductVariants] v ON v.[Id] = l.[VariantId];
                UPDATE l SET [VariantId] = v.[ProductId] FROM [OrderLines] l JOIN [ProductVariants] v ON v.[Id] = l.[VariantId];
                """);

            migrationBuilder.DropTable(
                name: "CategoryFacts");

            migrationBuilder.DropTable(
                name: "ProductFacts");

            migrationBuilder.DropTable(
                name: "ProductPhotos");

            migrationBuilder.DropTable(
                name: "ProductVariantValues");

            migrationBuilder.DropTable(
                name: "ProductOptionValues");

            migrationBuilder.DropTable(
                name: "ProductVariants");

            migrationBuilder.DropTable(
                name: "ProductOptions");

            migrationBuilder.DropColumn(
                name: "Summary",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "VariantName",
                table: "OrderLines");

            migrationBuilder.DropColumn(
                name: "VariantName",
                table: "CheckoutLines");

            migrationBuilder.RenameColumn(
                name: "VariantId",
                table: "OrderLines",
                newName: "ProductId");

            migrationBuilder.RenameIndex(
                name: "IX_OrderLines_VariantId",
                table: "OrderLines",
                newName: "IX_OrderLines_ProductId");

            migrationBuilder.RenameColumn(
                name: "VariantId",
                table: "CheckoutLines",
                newName: "ProductId");

            migrationBuilder.RenameIndex(
                name: "IX_CheckoutLines_VariantId",
                table: "CheckoutLines",
                newName: "IX_CheckoutLines_ProductId");

            migrationBuilder.RenameColumn(
                name: "VariantId",
                table: "CartItems",
                newName: "ProductId");

            migrationBuilder.RenameIndex(
                name: "IX_CartItems_VariantId",
                table: "CartItems",
                newName: "IX_CartItems_ProductId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Products_CompareAtPrice",
                table: "Products",
                sql: "[CompareAtPriceCents] IS NULL OR [CompareAtPriceCents] > [PriceCents]");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Products_DealDescription",
                table: "Products",
                sql: "[DealDescription] IS NULL OR [CompareAtPriceCents] IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Products_PriceCents",
                table: "Products",
                sql: "[PriceCents] > 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Products_Stock",
                table: "Products",
                sql: "[Stock] >= 0");

            migrationBuilder.AddForeignKey(
                name: "FK_CartItems_Products_ProductId",
                table: "CartItems",
                column: "ProductId",
                principalTable: "Products",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CheckoutLines_Products_ProductId",
                table: "CheckoutLines",
                column: "ProductId",
                principalTable: "Products",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderLines_Products_ProductId",
                table: "OrderLines",
                column: "ProductId",
                principalTable: "Products",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
