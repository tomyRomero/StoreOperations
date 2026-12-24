import type { Metadata } from "next";
import Link from "next/link";
import { X } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FilterTabs, ListFilters } from "@/components/admin/list/FilterTabs";
import { ListSearch } from "@/components/admin/list/ListSearch";
import { ParamSelect } from "@/components/admin/list/ParamSelect";
import { OrdersTable } from "@/components/admin/orders/OrdersTable";
import { Panel } from "@/components/admin/Panel";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { optional } from "@/lib/api/answers";
import type { AdminOrderSort, OrderStatus } from "@/lib/api/types";
import { listHref, nextSort, oneOf, withParams } from "@/lib/admin-lists";
import { adminOrdersPageSize, countAllOrders, countOrders, getAdminOrders } from "@/lib/data/admin-orders";
import { getAdminCustomer } from "@/lib/data/admin-customers";
import { getAdminSettings } from "@/lib/data/admin-store";
import { matches, orderStatusLabel, personName, plural } from "@/lib/format";
import { firstValue, idIn, pageNumber, searchText, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Orders" };

const statuses: OrderStatus[] = ["pending", "shipped", "delivered", "cancelled", "refunded"];
// Newest first is the default, so it has no ?sort of its own
const sorts: { value: AdminOrderSort; label: string }[] = [
  { value: "placed", label: "Oldest first" },
  { value: "total_desc", label: "Largest total" },
  { value: "total", label: "Smallest total" },
];
const path = "/admin/orders";

export default async function OrdersPage(props: { searchParams: Promise<SearchParams> }) {
  const params = await props.searchParams;
  const search = searchText(params.q);
  const status = oneOf(params.status, statuses);
  const sort = oneOf(params.sort, sorts.map((s) => s.value));
  const customerId = idIn(firstValue(params.customer) ?? "") ?? undefined;
  const page = pageNumber(params.page);

  const [orders, counts, store, settings, customer] = await Promise.all([
    getAdminOrders({ search, status, customerId, sort, page }),
    countOrders({ search, customerId }),
    countAllOrders(),
    getAdminSettings(),
    customerId ? optional(getAdminCustomer(customerId), null) : null,
  ]);

  const href = (changes: Record<string, string | undefined>) => listHref(path, withParams(params, changes));
  const sortHref = (column: string) => {
    const next = nextSort(sort ?? "placed_desc", column, true);
    return href({ sort: next === "placed_desc" ? undefined : next });
  };
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const narrowed = Boolean(search || customerId);

  return (
    <>
      <AdminPageHeader
        title="Orders"
        description={narrowed ? matches(orders.totalCount, "order") : `${plural(store.pending, "order")} to ship, ${store.shipped.toLocaleString("en-US")} on the way`}
      />
      <Panel>
        <ListFilters>
          <FilterTabs
            label="Orders by status"
            tabs={[undefined, ...statuses].map((s) => ({
              label: s ? orderStatusLabel(s) : "All",
              count: s ? counts[s] : total,
              href: href({ status: s }),
              current: s === status,
            }))}
          />
          <ListSearch label="Search orders by number, customer or email" placeholder="Order, customer or email" className="ml-auto" />
          <ParamSelect label="Sort" param="sort" anyLabel="Newest first" options={sorts} className="hidden phone:block" />
          {customerId && (
            <p className="flex w-fit items-center gap-1 rounded-lg bg-muted py-0.5 pl-3 pr-1">
              Orders from <span className="font-medium">{customer ? personName(customer.username) : `customer ${customerId}`}</span>
              <Link href={href({ customer: undefined })} className="grid size-8 place-items-center rounded-md hover:bg-border" aria-label="Show everyone's orders">
                <X className="size-4" aria-hidden />
              </Link>
            </p>
          )}
        </ListFilters>

        {orders.items.length > 0 ? (
          <OrdersTable
            orders={orders.items}
            now={new Date()}
            timeZone={settings.timeZoneId}
            emailByDefault={settings.emailCustomerOnStatusUpdateByDefault}
            sort={sort ?? "placed_desc"}
            sortHrefs={{ placed: sortHref("placed"), total: sortHref("total") }}
          />
        ) : narrowed || status ? (
          <Message
            title="No orders match"
            action={
              <Button asChild variant="outline">
                <Link href={path}>Show all orders</Link>
              </Button>
            }
          >
            Try another search or status.
          </Message>
        ) : (
          <Message title="No orders yet">Orders appear here as soon as customers pay.</Message>
        )}
      </Panel>
      <Pagination
        pathname={path}
        searchParams={params}
        page={orders.page}
        totalPages={orders.totalPages}
        totalCount={orders.totalCount}
        pageSize={adminOrdersPageSize}
        className="mt-4"
      />
    </>
  );
}
