import type { AdminOrderSummary } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { hasEnded, unrefunded } from "@/lib/order-progress";

// What an order in a list came to, with what went back while it's open, or what hasn't yet once it has ended
export function OrderTotal({ order }: { order: AdminOrderSummary }) {
  const [cents, text] = hasEnded(order.status) ? [unrefunded(order), "not refunded yet"] : [order.refundedCents, "refunded"];
  return (
    <>
      {formatMoney(order.totalCents)}
      {cents > 0 && (
        <span className="block whitespace-nowrap text-sm font-normal text-muted-foreground">
          {formatMoney(cents)} {text}
        </span>
      )}
    </>
  );
}
