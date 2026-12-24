using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StoreOps.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPhotoLightsAndStorefrontDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "DispatchDays",
                table: "StoreSettings",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroImageDarkKey",
                table: "StoreSettings",
                type: "varchar(300)",
                unicode: false,
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroImageKey",
                table: "StoreSettings",
                type: "varchar(300)",
                unicode: false,
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroTallImageDarkKey",
                table: "StoreSettings",
                type: "varchar(300)",
                unicode: false,
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroTallImageKey",
                table: "StoreSettings",
                type: "varchar(300)",
                unicode: false,
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "UnderPriceCents",
                table: "StoreSettings",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsCutOut",
                table: "ProductPhotos",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Light",
                table: "ProductPhotos",
                type: "varchar(7)",
                unicode: false,
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Line",
                table: "Categories",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.UpdateData(
                table: "StoreSettings",
                keyColumn: "Id",
                keyValue: 1,
                columns: new[] { "DispatchDays", "HeroImageDarkKey", "HeroImageKey", "HeroTallImageDarkKey", "HeroTallImageKey", "UnderPriceCents" },
                values: new object[] { null, null, null, null, null, null });

            migrationBuilder.AddCheckConstraint(
                name: "CK_StoreSettings_DispatchDays",
                table: "StoreSettings",
                sql: "[DispatchDays] IS NULL OR [DispatchDays] BETWEEN 0 AND 30");

            migrationBuilder.AddCheckConstraint(
                name: "CK_StoreSettings_UnderPrice",
                table: "StoreSettings",
                sql: "[UnderPriceCents] IS NULL OR [UnderPriceCents] > 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ProductPhotos_Light",
                table: "ProductPhotos",
                sql: "[Light] IS NULL OR [Light] LIKE '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_StoreSettings_DispatchDays",
                table: "StoreSettings");

            migrationBuilder.DropCheckConstraint(
                name: "CK_StoreSettings_UnderPrice",
                table: "StoreSettings");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ProductPhotos_Light",
                table: "ProductPhotos");

            migrationBuilder.DropColumn(
                name: "DispatchDays",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "HeroImageDarkKey",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "HeroImageKey",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "HeroTallImageDarkKey",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "HeroTallImageKey",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "UnderPriceCents",
                table: "StoreSettings");

            migrationBuilder.DropColumn(
                name: "IsCutOut",
                table: "ProductPhotos");

            migrationBuilder.DropColumn(
                name: "Light",
                table: "ProductPhotos");

            migrationBuilder.DropColumn(
                name: "Line",
                table: "Categories");
        }
    }
}
