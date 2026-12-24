import Link from "next/link";
import { ProductThumb } from "@/components/products/ProductThumb";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import type { OrderSummary } from "@/lib/api/types";
import { countOfItems } from "@/lib/cart";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { hasEnded } from "@/lib/order-progress";
import { cn } from "@/lib/utils";

type Props = {
  order: OrderSummary;
  timeZone: string;
  // h2 when the rows sit right under the page's title, h3 under a section heading
  heading?: "h2" | "h3";
};

// An order as a row of a list; all of it leads to the order's page
export function OrderCard({ order, timeZone, heading: Heading = "h3" }: Props) {
  const ended = hasEnded(order.status);

  return (
    <article className="relative grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b py-4 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-3 has-[a:focus-visible]:rounded-field has-[a:focus-visible]:outline-ring sm:grid-cols-[68px_minmax(0,1fr)_170px_100px]">
      {order.imageUrl ? (
        <ProductThumb imageUrl={order.imageUrl} light={order.light} isCutOut={order.isCutOut} sizes="68px" className={cn("size-17 rounded-field max-sm:row-span-2", ended && "opacity-50")} />
      ) : (
        <span aria-hidden className="size-17 rounded-field bg-surface-3 max-sm:row-span-2" />
      )}
      <div className="min-w-0">
        <Heading className="font-sans text-base font-medium tracking-normal">
          <Link href={`/account/orders/${order.orderNumber}`} className="outline-none after:absolute after:inset-0">
            <span className="sr-only">Order </span>#{order.orderNumber}
          </Link>
        </Heading>
        <p className="text-[15px] text-muted-foreground">
          {formatDate(order.placedAtUtc, timeZone)}, {countOfItems(order.itemCount)}
        </p>
      </div>
      <OrderStatusBadge status={order.status} className="justify-self-start max-sm:col-start-2 max-sm:row-start-2" />
      <span className="justify-self-end font-medium tabular-nums max-sm:col-start-3 max-sm:row-start-1 max-sm:self-start">{formatMoney(order.totalCents)}</span>
    </article>
  );
}
