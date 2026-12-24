import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Avatar } from "@/components/admin/AdminUserMenu";
import { FilterTabs, ListFilters } from "@/components/admin/list/FilterTabs";
import { ListSearch } from "@/components/admin/list/ListSearch";
import { ParamSelect } from "@/components/admin/list/ParamSelect";
import { RowLink } from "@/components/admin/list/RowLink";
import { SortableHead } from "@/components/admin/list/SortableHead";
import { Panel } from "@/components/admin/Panel";
import { Message } from "@/components/shared/Message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AccountRole, AdminCustomerSort } from "@/lib/api/types";
import { listHref, nextSort, oneOf, withParams } from "@/lib/admin-lists";
import { adminCustomersPageSize, getAdminCustomers } from "@/lib/data/admin-customers";
import { getAdminSettings } from "@/lib/data/admin-store";
import { formatDate, matches, personName, plural } from "@/lib/format";
import { pageNumber, searchText, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Customers" };

const path = "/admin/customers";
const tabs: { role?: AccountRole; label: string }[] = [{ label: "Everyone" }, { role: "customer", label: "Customers" }, { role: "admin", label: "Admins" }];
// Newest first is the default, so it has no ?sort of its own
const sorts: { value: AdminCustomerSort; label: string }[] = [
  { value: "joined", label: "Oldest first" },
  { value: "username", label: "Name, A to Z" },
  { value: "username_desc", label: "Name, Z to A" },
];

export default async function CustomersPage(props: { searchParams: Promise<SearchParams> }) {
  const params = await props.searchParams;
  const search = searchText(params.q);
  const role = oneOf(params.role, ["customer", "admin"] as const);
  const sort = oneOf(params.sort, sorts.map((s) => s.value));
  const page = pageNumber(params.page);

  const [customers, settings] = await Promise.all([getAdminCustomers({ search, role, sort, page }), getAdminSettings()]);

  const href = (changes: Record<string, string | undefined>) => listHref(path, withParams(params, changes));
  const sortHref = (column: string, firstDescending: boolean) => {
    const next = nextSort(sort ?? "joined_desc", column, firstDescending);
    return href({ sort: next === "joined_desc" ? undefined : next });
  };
  const filtered = Boolean(search || role);

  return (
    <>
      <AdminPageHeader title="Customers" description={(filtered ? matches : plural)(customers.totalCount, "account")} />
      <Panel>
        <ListFilters>
          <FilterTabs label="Accounts by role" tabs={tabs.map((tab) => ({ label: tab.label, href: href({ role: tab.role }), current: tab.role === role }))} />
          <ListSearch label="Search accounts by username, email or id" placeholder="Username, email or id" className="ml-auto" />
          <ParamSelect label="Sort" param="sort" anyLabel="Newest first" options={sorts} className="hidden phone:block" />
        </ListFilters>

        {customers.items.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead label="Account" column="username" sort={sort ?? "joined_desc"} href={sortHref("username", false)} />
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <SortableHead label="Joined" column="joined" sort={sort ?? "joined_desc"} href={sortHref("joined", true)} className="w-44" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.items.map((customer) => (
                <TableRow key={customer.id} className="phone:grid-cols-[minmax(0,1fr)_auto]">
                  <TableCell className="phone:row-span-2">
                    <div className="flex items-center gap-3">
                      <Avatar username={customer.username} />
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <RowLink href={`/admin/customers/${customer.id}`}>{personName(customer.username)}</RowLink>
                        <span className="block text-sm text-muted-foreground">{customer.email}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="phone:col-start-2 phone:row-start-2 phone:justify-self-end">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {customer.isAdmin ? <Badge variant="accent">Admin</Badge> : <span className="text-muted-foreground phone:hidden">Customer</span>}
                      {customer.isDisabled && <Badge variant="sale">Disabled</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums phone:col-start-2 phone:row-start-1">
                    {customer.orderCount.toLocaleString("en-US")}
                    <span className="hidden phone:inline"> {customer.orderCount === 1 ? "order" : "orders"}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground phone:hidden">{formatDate(customer.joinedAtUtc, settings.timeZoneId)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : filtered ? (
          <Message
            title="No accounts match"
            action={
              <Button asChild variant="outline">
                <Link href={path}>Show everyone</Link>
              </Button>
            }
          >
            Try another search or role.
          </Message>
        ) : (
          <Message title="No accounts yet">Customers appear here when they sign up.</Message>
        )}
      </Panel>
      <Pagination
        pathname={path}
        searchParams={params}
        page={customers.page}
        totalPages={customers.totalPages}
        totalCount={customers.totalCount}
        pageSize={adminCustomersPageSize}
        className="mt-4"
      />
    </>
  );
}
