import type { Metadata } from "next";
import Link from "next/link";
import { NoOrders } from "@/components/account/NoOrders";
import { OrderCard } from "@/components/account/OrderCard";
import { Pagination } from "@/components/ui/pagination";
import { getOrders } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";
import { pageNumber, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  const [orders, settings] = await Promise.all([getOrders(pageNumber(searchParams.page)), getStoreSettings()]);

  return (
    <div className="grid gap-6">
      <h1 className="text-h1">Your orders</h1>

      {orders.totalCount === 0 ? (
        <NoOrders />
      ) : (
        <>
          <ul>
            {orders.items.map((order) => (
              <li key={order.orderNumber}>
                <OrderCard order={order} timeZone={settings.timeZoneId} heading="h2" />
              </li>
            ))}
          </ul>
          {orders.totalPages > 1 && (
            <Pagination
              pathname="/account/orders"
              searchParams={searchParams}
              page={orders.page}
              totalPages={orders.totalPages}
              totalCount={orders.totalCount}
              pageSize={orders.pageSize}
            />
          )}
          <p className="text-[15px] text-muted-foreground">
            Something wrong with an order?{" "}
            <Link href="/contact" className="text-foreground underline underline-offset-3">
              Ask us
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
