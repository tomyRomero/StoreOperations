import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { OrderItems } from "@/components/admin/orders/OrderItems";
import { RefundButton } from "@/components/admin/orders/RefundButton";
import { Shipping } from "@/components/admin/orders/Shipping";
import { orderTitleId } from "@/components/admin/orders/use-order-update";
import { Panel, panelLink } from "@/components/admin/Panel";
import { OrderTotals } from "@/components/checkout/OrderLines";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import { Button } from "@/components/ui/button";
import type { AdminOrder } from "@/lib/api/types";
import { getAdminOrder } from "@/lib/data/admin-orders";
import { getAdminSettings } from "@/lib/data/admin-store";
import { addressLines, carrierName, formatMoment, personName } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { endingOf, hasEnded } from "@/lib/order-progress";

type Props = { params: Promise<{ orderNumber: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: `Order ${(await props.params).orderNumber}` };
}

export default async function AdminOrderPage(props: Props) {
  const { orderNumber } = await props.params;
  const [order, settings] = await Promise.all([getAdminOrder(orderNumber), getAdminSettings()]);
  if (!order) notFound();

  const moment = (utc: string) => formatMoment(utc, settings.timeZoneId, new Date());
  const { recipientName } = order.shipTo;
  const update = { order, customer: recipientName.split(" ")[0], emailByDefault: settings.emailCustomerOnStatusUpdateByDefault };
  const customer = order.username && personName(order.username);
  const ending = endingOf(order);

  return (
    <>
      <AdminPageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span id={orderTitleId} tabIndex={-1}>
              {recipientName}
            </span>
            <OrderStatusBadge status={order.status} />
          </span>
        }
        description={`Order ${order.orderNumber}, placed ${moment(order.placedAtUtc).replace(/^(Today|Yesterday)/, (day) => day.toLowerCase())}`}
        actions={
          // Payments run in Stripe's test mode only, so this opens the test dashboard. The demo orders were never paid there.
          order.stripePaymentIntentId.startsWith("pi_") && (
            <Button asChild variant="outline">
              <a href={`https://dashboard.stripe.com/test/payments/${order.stripePaymentIntentId}`} target="_blank" rel="noopener noreferrer">
                Payment in Stripe
                <ArrowUpRight aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
          )
        }
      />

      {/* On a phone the two columns become one, with the history last */}
      <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:flex max-[1000px]:flex-col max-[1000px]:items-stretch phone:gap-3.5">
        <div className="grid gap-4.5 max-[1000px]:contents">
          <OrderItems order={order}>
            <div className="grid gap-3 border-t px-5 py-4 phone:px-4">
              <OrderTotals totals={order} totalLabel="Paid" />
              {noticesFor(order).map((notice) => (
                <p key={notice} className="rounded-lg bg-warning-subtle px-3 py-2 text-[14.5px] text-warning">
                  {notice}
                </p>
              ))}
            </div>
          </OrderItems>
          <Panel title="History" className="max-[1000px]:order-1">
            <ol className="px-5 pb-1 phone:px-4">
              {order.timeline.toReversed().map((step) => (
                <li
                  key={`${step.status}-${step.changedAtUtc}`}
                  className="relative pb-4 pl-6 before:absolute before:left-1 before:top-1.5 before:size-2.25 before:rounded-full before:bg-accent after:absolute after:-bottom-1 after:left-2 after:top-4.5 after:w-px after:bg-border last:after:hidden"
                >
                  <p className="font-medium">{stepText(order, step.status)}</p>
                  <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {moment(step.changedAtUtc)}, {step.changedBy ? `by ${personName(step.changedBy)}` : step.status !== "pending" ? "by the store" : customer ? `by ${customer}` : "as a guest"}
                  </p>
                  {step.note && <p className="mt-1.5 rounded-lg bg-muted px-3 py-2 [overflow-wrap:anywhere]">{step.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid gap-4.5 max-[1000px]:gap-4.5 phone:gap-3.5">
          {/* A new version of the order starts its form again */}
          <Shipping key={order.rowVersion} {...update} />
          <Panel title="Ship to">
            <div className="grid gap-3 px-5 pb-5 [overflow-wrap:anywhere] phone:px-4">
              <address className="not-italic leading-normal">
                {[recipientName, ...addressLines(order.shipTo)].map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
              <a href={`mailto:${order.customerEmail}`} className={`w-fit ${panelLink}`}>
                {order.customerEmail}
              </a>
              <p className="border-t pt-3">
                {customer === null ? (
                  <>
                    Bought as a guest.{" "}
                    <Link href={`/admin/orders?q=${encodeURIComponent(order.customerEmail)}`} className={panelLink}>
                      All their orders
                    </Link>
                  </>
                ) : (
                  <>
                    Has an account,{" "}
                    <Link href={`/admin/customers/${order.customerId}`} className={panelLink}>
                      {customer}
                    </Link>
                  </>
                )}
              </p>
            </div>
          </Panel>
          {ending && (
            <Panel className="p-5 phone:p-4">
              <RefundButton {...update} ending={ending} />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function stepText(order: AdminOrder, status: AdminOrder["status"]): string {
  switch (status) {
    case "pending":
      return `Placed and paid, ${formatMoney(order.totalCents)}`;
    case "shipped":
      return order.carrier && order.carrier !== "other" ? `Shipped with ${carrierName(order.carrier)}` : "Shipped";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    case "refunded":
      return "Refunded";
  }
}

// What Stripe knows about the money that the sums alone wouldn't explain
function noticesFor({ status, refundPending, refundedCents, totalCents, disputedCents }: AdminOrder): string[] {
  const notices: string[] = [];
  if (refundPending) notices.push("Stripe hasn't confirmed this refund yet. We keep trying until it goes through.");
  else if (hasEnded(status) && refundedCents < totalCents)
    notices.push(`Stripe shows ${formatMoney(refundedCents)} of ${formatMoney(totalCents)} refunded. Open the payment in Stripe to check.`);
  if (disputedCents > 0)
    notices.push(`The customer asked their bank for ${formatMoney(disputedCents)} back. Open the payment in Stripe to see where it stands.`);
  return notices;
}
