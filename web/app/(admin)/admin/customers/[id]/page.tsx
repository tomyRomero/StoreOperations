import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AccountAccessButton } from "@/components/admin/customers/AccountAccessButton";
import { RowLink } from "@/components/admin/list/RowLink";
import { OrderTotal } from "@/components/admin/orders/OrderTotal";
import { Panel, panelLink } from "@/components/admin/Panel";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminCustomer } from "@/lib/data/admin-customers";
import { getAdminSettings } from "@/lib/data/admin-store";
import { addressLines, formatDate, formatMoment, personName } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }> };

async function customerFor(props: Props) {
  const id = idIn((await props.params).id);
  return id ? getAdminCustomer(id) : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const customer = await customerFor(props);
  return { title: customer ? personName(customer.username) : "Customer" };
}

export default async function CustomerPage(props: Props) {
  const [customer, settings] = await Promise.all([customerFor(props), getAdminSettings()]);
  if (!customer) notFound();

  const timeZone = settings.timeZoneId;
  const now = new Date();

  return (
    <>
      <AdminPageHeader
        back={{ href: "/admin/customers", label: "Customers" }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {personName(customer.username)}
            {customer.isAdmin && <Badge variant="accent">Admin</Badge>}
            {customer.isDisabled && <Badge variant="sale">Disabled</Badge>}
          </span>
        }
        description={`Joined ${formatDate(customer.joinedAtUtc, timeZone)}`}
        actions={<AccountAccessButton customer={customer} />}
      />

      <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:grid-cols-1 phone:gap-3.5">
        <Panel
          title="Latest orders"
          aside={
            customer.orderCount > customer.recentOrders.length && (
              <Link href={`/admin/orders?customer=${customer.id}`} className={panelLink}>
                See all {customer.orderCount.toLocaleString("en-US")}
              </Link>
            )
          }
        >
          {customer.recentOrders.length === 0 ? (
            <p className="border-t px-5 py-6 text-center text-muted-foreground">No orders yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Placed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="phone:border-t">
                {customer.recentOrders.map((order) => (
                  <TableRow key={order.orderNumber} className="phone:grid-cols-[minmax(0,1fr)_auto]">
                    <TableCell>
                      <RowLink href={`/admin/orders/${order.orderNumber}`}>{order.orderNumber}</RowLink>
                    </TableCell>
                    <TableCell className="whitespace-nowrap phone:col-start-1 phone:row-start-2 phone:text-sm phone:text-muted-foreground">
                      {formatMoment(order.placedAtUtc, timeZone, now)}
                    </TableCell>
                    <TableCell className="phone:col-start-2 phone:row-start-2">
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums phone:col-start-2 phone:row-start-1">
                      <OrderTotal order={order} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <div className="grid gap-4.5 phone:gap-3.5">
          <Panel title="Account">
            <div className="grid gap-3.5 px-5 pb-5 phone:px-4">
              <a href={`mailto:${customer.email}`} className={`w-fit [overflow-wrap:anywhere] ${panelLink}`}>
                {customer.email}
              </a>
              <dl className="flex flex-wrap gap-x-7 gap-y-2 border-t pt-3.5">
                {[
                  { label: "Orders", value: customer.orderCount.toLocaleString("en-US") },
                  { label: "Spent", value: formatMoney(customer.spentCents) },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-[22px]/tight font-semibold tracking-[-0.03em] tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted-foreground">With shipping and tax, without cancelled and refunded orders.</p>
            </div>
          </Panel>
          <Panel title="Addresses">
            {customer.addresses.length === 0 ? (
              <p className="px-5 pb-5 text-muted-foreground phone:px-4">None saved.</p>
            ) : (
              <ul className="pb-1">
                {customer.addresses.map((address) => (
                  <li key={address.id} className="border-t px-5 py-3.5 phone:px-4">
                    <address className="not-italic leading-normal [overflow-wrap:anywhere]">
                      <span className="flex flex-wrap items-center gap-2 font-medium">
                        {address.recipientName}
                        {address.isDefault && <Badge>Default</Badge>}
                      </span>
                      {addressLines(address).map((line) => (
                        <span key={line} className="block text-muted-foreground">
                          {line}
                        </span>
                      ))}
                    </address>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
