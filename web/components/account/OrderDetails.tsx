import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { BuyAgainButton } from "./BuyAgainButton";
import { OrderContents, OrderHelp } from "./OrderContents";
import { OrderPanel } from "./OrderPanel";
import { CopyButton } from "../shared/CopyButton";
import { Button } from "../ui/button";
import type { Order } from "@/lib/api/types";
import { carrierName } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { hasEnded } from "@/lib/order-progress";

// One order as its buyer sees it, in a customer's account or behind a guest's private link. `aside` goes
// under the order's number, beside the items.
export function OrderDetails({ order, timeZone, aside }: { order: Order; timeZone: string; aside?: ReactNode }) {
  const ended = hasEnded(order.status);
  const refund = refundText(order);
  const carrier = order.carrier && order.carrier !== "other" ? carrierName(order.carrier) : null;

  return (
    <div>
      <OrderPanel order={order} timeZone={timeZone}>
        {refund && <p className="mt-3.5 max-w-[56ch] text-pretty text-lg text-ink-2">{refund}</p>}
        {order.trackingNumber && (
          <div className="mt-3 flex items-center gap-1.5 text-lg text-ink-2">
            <p className="min-w-0 [overflow-wrap:anywhere]">
              {carrier ?? "Tracking number"} {order.trackingNumber}
            </p>
            <CopyButton value={order.trackingNumber} label="Copy the tracking number" />
          </div>
        )}
        {order.trackingUrl && !ended && (
          <Button asChild size="pill" className="mt-4 [&_svg]:size-4.5">
            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer">
              Track the package
              <ArrowUpRight aria-hidden />
              <span className="sr-only"> (opens the carrier&apos;s site)</span>
            </a>
          </Button>
        )}
      </OrderPanel>
      <OrderContents order={order}>
        <section aria-labelledby="order-heading" className="grid gap-3.5">
          <h2 id="order-heading" className="text-2xl font-semibold tracking-[-0.03em]">
            Order #{order.orderNumber}
          </h2>
          <BuyAgainButton lines={order.lines} />
          <OrderHelp className="justify-self-center" />
        </section>
        {aside}
      </OrderContents>
    </div>
  );
}

// What went back to the buyer's card, or is on its way there. A note says why an order ended.
function refundText({ status, timeline, totalCents, refundedCents }: Order): string | null {
  const ended = hasEnded(status);
  const toCome = ended ? totalCents - refundedCents : 0;
  const text =
    toCome > 0
      ? `${formatMoney(toCome)} goes back to your card, usually within 5 to 10 business days.`
      : refundedCents > 0
        ? `${formatMoney(refundedCents)} went back to your card. It usually shows there within 5 to 10 business days.`
        : null;
  const note = ended && timeline.findLast((step) => step.note)?.note;
  return [note, text].filter(Boolean).join(" ") || null;
}
