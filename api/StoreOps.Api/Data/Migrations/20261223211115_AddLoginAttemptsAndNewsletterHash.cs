using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StoreOps.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddLoginAttemptsAndNewsletterHash : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "NewsletterHash",
                table: "EmailOutbox",
                type: "char(64)",
                unicode: false,
                fixedLength: true,
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "LoginAttemptCounts",
                columns: table => new
                {
                    EmailHash = table.Column<string>(type: "char(64)", unicode: false, fixedLength: true, maxLength: 64, nullable: false),
                    Count = table.Column<int>(type: "int", nullable: false),
                    EndsAtUtc = table.Column<DateTime>(type: "datetime2(3)", precision: 3, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoginAttemptCounts", x => x.EmailHash);
                });

            migrationBuilder.CreateIndex(
                name: "UX_EmailOutbox_NewsletterHash_ToAddress",
                table: "EmailOutbox",
                columns: new[] { "NewsletterHash", "ToAddress" },
                unique: true,
                filter: "[NewsletterHash] IS NOT NULL AND [Status] <> 'Failed'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoginAttemptCounts");

            migrationBuilder.DropIndex(
                name: "UX_EmailOutbox_NewsletterHash_ToAddress",
                table: "EmailOutbox");

            migrationBuilder.DropColumn(
                name: "NewsletterHash",
                table: "EmailOutbox");
        }
    }
}
