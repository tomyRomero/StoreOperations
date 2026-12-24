using Microsoft.EntityFrameworkCore;
using StoreOps.Api.Common;
using StoreOps.Api.Dashboard.Models;
using StoreOps.Api.Data;
using StoreOps.Api.Images;

namespace StoreOps.Api.Dashboard.Services;

// The admin's landing page: how the store did over the last N of its days, compared with the N days before
public sealed class DashboardService(AppDbContext db, TimeProvider clock)
{
    public const int TopProductCount = 5;

    public async Task<DashboardResponse> GetAsync(int days, CancellationToken ct)
    {
        var timeZoneId = await db.StoreSettings.Select(s => s.TimeZoneId).SingleAsync(ct);
        var zone = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);

        var nowUtc = clock.GetUtcNow().UtcDateTime;
        var today = StoreDays.Of(nowUtc, zone);
        var first = today.AddDays(1 - days);
        var fromUtc = StoreDays.StartUtc(first, zone);
        var previousFromUtc = StoreDays.StartUtc(first.AddDays(-days), zone);

        // Both periods' orders, small enough to count here; grouping by the store's days needs the
        // time zone conversion, which SQL Server can't do with IANA time zones
        var orders = await db.Orders
            .ThatWentAhead()
            .Where(o => o.PlacedAtUtc >= previousFromUtc && o.PlacedAtUtc <= nowUtc)
            .Select(o => new { o.PlacedAtUtc, o.SubtotalCents })
            .ToListAsync(ct);
        var now = orders.Where(o => o.PlacedAtUtc >= fromUtc).ToList();
        var before = orders.Where(o => o.PlacedAtUtc < fromUtc).ToList();

        var revenue = new Comparison(now.Sum(o => o.SubtotalCents), before.Sum(o => o.SubtotalCents));
        var orderCount = new Comparison(now.Count, before.Count);
        var byDay = orders
            .GroupBy(o => StoreDays.Of(o.PlacedAtUtc, zone))
            .ToDictionary(g => g.Key, g => (Revenue: g.Sum(o => o.SubtotalCents), Orders: g.Count()));

        return new DashboardResponse(
            first,
            today,
            timeZoneId,
            new DashboardKpis(
                revenue,
                orderCount,
                new Comparison(Average(revenue.Value, orderCount.Value), Average(revenue.Previous, orderCount.Previous)),
                new Comparison(
                    await NewCustomersAsync(fromUtc, nowUtc, ct),
                    await NewCustomersAsync(previousFromUtc, fromUtc, ct))),
            Enumerable.Range(0, days)
                .Select(i => first.AddDays(i))
                .Select(day => new DailyRevenue(
                    day, byDay.GetValueOrDefault(day).Revenue, byDay.GetValueOrDefault(day).Orders,
                    byDay.GetValueOrDefault(day.AddDays(-days)).Revenue))
                .ToList(),
            await TopProductsAsync(fromUtc, nowUtc, ct));
    }

    // What sold most, under the names the products have now
    private async Task<IReadOnlyList<TopProduct>> TopProductsAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct)
    {
        var best = await db.Orders
            .ThatWentAhead()
            .Where(o => o.PlacedAtUtc >= fromUtc && o.PlacedAtUtc <= toUtc)
            .SelectMany(o => o.Lines)
            .GroupBy(l => l.Variant.ProductId)
            .Select(g => new { ProductId = g.Key, Quantity = g.Sum(l => l.Quantity), Revenue = g.Sum(l => l.LineTotalCents) })
            .OrderByDescending(p => p.Quantity).ThenBy(p => p.ProductId)
            .Take(TopProductCount)
            .ToListAsync(ct);

        var ids = best.Select(p => p.ProductId).ToList();
        var products = await db.Products
            .Where(p => ids.Contains(p.Id))
            .Select(p => new { p.Id, p.Name, Photo = p.Photos.OrderBy(f => f.Position).Select(f => new { f.ImageKey, f.IsCutOut }).FirstOrDefault()! })
            .ToDictionaryAsync(p => p.Id, ct);

        return best
            .Select(p => (Sales: p, Product: products[p.ProductId]))
            .Select(p => new TopProduct(
                p.Sales.ProductId, p.Product.Name, ImageKeys.UrlFor(p.Product.Photo.ImageKey), p.Product.Photo.IsCutOut,
                p.Sales.Quantity, p.Sales.Revenue))
            .ToList();
    }

    // Accounts made in the period, not counting admins
    private Task<int> NewCustomersAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct)
    {
        var adminIds = db.AdminUserIds();
        return db.Users.CountAsync(u => u.CreatedAtUtc >= fromUtc && u.CreatedAtUtc < toUtc && !adminIds.Contains(u.Id), ct);
    }

    private static int Average(int totalCents, int count) => count == 0 ? 0 : (int)Math.Round((double)totalCents / count);
}
