import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Figures } from "@/components/admin/dashboard/Figures";
import { FirstSteps } from "@/components/admin/dashboard/FirstSteps";
import { RangePicker } from "@/components/admin/dashboard/RangePicker";
import { SalesChart } from "@/components/admin/dashboard/SalesChart";
import { Today } from "@/components/admin/dashboard/Today";
import { RowLink } from "@/components/admin/list/RowLink";
import { OrderTotal } from "@/components/admin/orders/OrderTotal";
import { Pile } from "@/components/admin/orders/Pile";
import { Panel, panelLink } from "@/components/admin/Panel";
import { Thumb } from "@/components/admin/Thumb";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminOrderSummary, Dashboard } from "@/lib/api/types";
import { greeting, parseRange } from "@/lib/dashboard";
import { countProducts, getAdminProducts } from "@/lib/data/admin-catalog";
import { countAllOrders, getAdminOrders } from "@/lib/data/admin-orders";
import { getDashboard } from "@/lib/data/admin-store";
import { getStoreSettings } from "@/lib/data/catalog";
import { formatMoment, personName, plural, storeDay } from "@/lib/format";
import { formatMoneyBrief } from "@/lib/money";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

// Days are the store's days, in its time zone
export default async function DashboardPage(props: { searchParams: Promise<{ days?: string | string[] }> }) {
  const days = parseRange((await props.searchParams).days);
  const [dashboard, orders, waiting, products, lowest, settings, user] = await Promise.all([
    getDashboard(days),
    countAllOrders(),
    // The ones that have waited longest
    getAdminOrders({ status: "pending", sort: "placed", pageSize: 5 }),
    countProducts(),
    getAdminProducts({ stock: "restock", sort: "stock", pageSize: 4 }),
    getStoreSettings(),
    getCurrentUser(),
  ]);

  const now = new Date();
  const { timeZoneId } = dashboard;
  const sellsYet = Object.values(orders).some((count) => count > 0);
  const stock = [products.low > 0 && `${products.low} running low`, products.soldOut > 0 && `${products.soldOut} sold out`].filter(Boolean).join(", ");

  return (
    <>
      <AdminPageHeader
        title={`${greeting(now, timeZoneId)}${user ? `, ${personName(user.username)}` : ""}`}
        description={new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: timeZoneId }).format(now)}
        actions={sellsYet && <RangePicker days={days} className="phone:hidden" />}
      />

      {/* Where there's room for one column only, the day's jobs come first */}
      <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:flex max-[1000px]:flex-col max-[1000px]:items-stretch phone:gap-3.5">
        <div className="grid gap-4.5 max-[1000px]:contents">
          {sellsYet ? (
            <>
              <Panel>
                <h2 className="sr-only">Sales</h2>
                <RangePicker days={days} className="mx-3.5 mb-0.5 mt-3.5 hidden phone:flex" />
                <Figures kpis={dashboard.kpis} days={days} />
                <div className="grid grid-cols-1 gap-3 px-5 pb-4 pt-4 phone:px-3.5">
                  <SalesChart days={dashboard.revenueByDay} />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="h-0.75 w-4 rounded-full bg-accent" />
                      These {days} days
                    </span>
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="w-5 border-t-2 border-dashed border-muted-foreground" />
                      The {days} before
                    </span>
                    <span className="ml-auto phone:ml-0">Before shipping and tax, without cancelled or refunded orders</span>
                  </div>
                </div>
              </Panel>
              <ToShip orders={waiting.items} total={orders.pending} now={now} timeZone={timeZoneId} />
            </>
          ) : (
            <FirstSteps products={products.active} settings={settings} />
          )}
        </div>

        <div className="grid gap-4.5 max-[1000px]:contents">
          <Today
            toShip={orders.pending}
            waiting={waitingSince(waiting.items[0], now, timeZoneId)}
            toRestock={products.low + products.soldOut}
            stock={stock || (products.active > 0 ? "Everything has enough left" : "Nothing in the store yet")}
            lowest={lowest.items}
          />
          {sellsYet && <BestSellers products={dashboard.topProducts} days={days} />}
        </div>
      </div>
    </>
  );
}

function waitingSince(oldest: AdminOrderSummary | undefined, now: Date, timeZone: string): string {
  if (!oldest) return "Nothing waits to be packed";
  const daysAgo = (Date.parse(storeDay(now, timeZone)) - Date.parse(storeDay(oldest.placedAtUtc, timeZone))) / 86_400_000;
  if (daysAgo === 0) return "All from today";
  if (daysAgo === 1) return "The oldest is from yesterday";
  const day = new Intl.DateTimeFormat("en-US", { ...(daysAgo < 7 ? { weekday: "long" } : { month: "long", day: "numeric" }), timeZone });
  return `The oldest is from ${day.format(new Date(oldest.placedAtUtc))}`;
}

type ToShipProps = { orders: AdminOrderSummary[]; total: number; now: Date; timeZone: string };

function ToShip({ orders, total, now, timeZone }: ToShipProps) {
  const all = total > orders.length ? { href: "/admin/orders?status=pending", label: `See all ${total.toLocaleString("en-US")}` } : { href: "/admin/orders", label: "See all orders" };
  return (
    <Panel
      title="Orders to ship"
      aside={
        <Link href={all.href} className={panelLink}>
          {all.label}
        </Link>
      }
    >
      {orders.length === 0 ? (
        <p className="border-t px-5 py-6 text-center text-muted-foreground">Everything has shipped. The next order shows up here.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead className="min-[821px]:@max-2xl:hidden">Items</TableHead>
              <TableHead>Placed</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-24">
                <span className="sr-only">Pack</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="phone:border-t">
            {orders.map((order) => (
              <TableRow key={order.orderNumber} className="phone:grid-cols-[minmax(0,1fr)_auto]">
                <TableCell className="min-w-36 [overflow-wrap:anywhere] phone:min-w-0">
                  <RowLink href={`/admin/orders/${order.orderNumber}`} className="block">
                    {order.customerName}
                  </RowLink>
                  <span className="block text-sm text-muted-foreground">{order.orderNumber}</span>
                </TableCell>
                <TableCell className="min-[821px]:@max-2xl:hidden phone:row-start-3 phone:mt-1.5">
                  <Pile order={order} />
                </TableCell>
                <TableCell className="whitespace-nowrap phone:row-start-2 phone:text-sm phone:text-muted-foreground">{formatMoment(order.placedAtUtc, timeZone, now)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums phone:col-start-2 phone:row-start-1 phone:self-start">
                  <OrderTotal order={order} />
                </TableCell>
                {/* The row is the link; this is what it's for */}
                <TableCell className="text-right phone:col-start-2 phone:row-start-3 phone:self-end">
                  <span aria-hidden className={cn(buttonVariants({ variant: "outline" }))}>
                    Pack
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

function BestSellers({ products, days }: { products: Dashboard["topProducts"]; days: number }) {
  return (
    <Panel title="Best sellers" aside={<span className="text-sm text-muted-foreground">{days} days</span>} className="max-[1000px]:order-1">
      {products.length === 0 ? (
        <p className="border-t px-5 py-6 text-center text-muted-foreground">Nothing sold in these {days} days.</p>
      ) : (
        <ul>
          {products.map((product) => (
            <li key={product.productId}>
              <Link href={`/admin/products/${product.productId}`} className="flex items-center gap-3 border-t px-5 py-2.25 transition-colors hover:bg-muted/60 phone:px-4">
                <Thumb photo={product} size={46} />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-medium">{product.name}</span>
                  <span className="block text-sm text-muted-foreground tabular-nums">{formatMoneyBrief(product.revenueCents)}</span>
                </span>
                <span className="font-medium tabular-nums">{plural(product.quantity, "sold", "sold")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
