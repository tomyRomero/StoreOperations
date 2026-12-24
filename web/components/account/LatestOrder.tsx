import Link from "next/link";
import { ProductThumb } from "@/components/products/ProductThumb";
import { Button } from "@/components/ui/button";
import type { Order } from "@/lib/api/types";
import { countOfItems } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { OrderPanel } from "./OrderPanel";

// The newest order on the account's first page, as its own page opens
export function LatestOrder({ order, timeZone }: { order: Order; timeZone: string }) {
  const items = order.lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <OrderPanel order={order} timeZone={timeZone} heading="h2">
      <p className="mt-3 text-ink-2">
        Order #{order.orderNumber}, {countOfItems(items)}, {formatMoney(order.totalCents)}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-4">
        <div className="flex gap-2">
          {order.lines.slice(0, 3).map((line) => (
            <ProductThumb key={line.variantId} imageUrl={line.imageUrl} light={line.light} isCutOut={line.isCutOut} sizes="68px" className="size-17 rounded-field" />
          ))}
        </div>
        <Button asChild size="pill">
          <Link href={`/account/orders/${order.orderNumber}`}>See your order</Link>
        </Button>
      </div>
    </OrderPanel>
  );
}
