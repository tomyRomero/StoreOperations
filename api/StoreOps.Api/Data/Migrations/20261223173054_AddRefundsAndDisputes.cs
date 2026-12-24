using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StoreOps.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddRefundsAndDisputes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DisputedCents",
                table: "Orders",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "RefundedCents",
                table: "Orders",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "StripePending",
                table: "Orders",
                type: "bit",
                nullable: false,
                defaultValue: false);

            // Until now an order was only cancelled or refunded once its money had gone back in full
            migrationBuilder.Sql(
                "UPDATE [Orders] SET [RefundedCents] = [TotalCents] WHERE [Status] IN ('Cancelled', 'Refunded');");

            migrationBuilder.CreateIndex(
                name: "IX_Orders_StripePending",
                table: "Orders",
                column: "Id",
                filter: "[StripePending] = 1");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Orders_StripePending",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "DisputedCents",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "RefundedCents",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "StripePending",
                table: "Orders");
        }
    }
}
