import Link from "next/link";
import type { ReactNode } from "react";
import { OrderLines, OrderTotals } from "../checkout/OrderLines";
import type { Order } from "@/lib/api/types";
import { addressLines } from "@/lib/format";
import { cn } from "@/lib/utils";

// Under an order's panel: what's in it and what it came to, and beside that where it goes and `children`
export function OrderContents({ order, children }: { order: Order; children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid gap-9 pt-9 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @3xl:gap-16 @3xl:pt-11">
        <section aria-labelledby="items-heading" className="grid content-start gap-4">
          <h2 id="items-heading" className="-mb-2 text-2xl font-semibold tracking-[-0.03em]">
            What&apos;s in it
          </h2>
          <OrderLines lines={order.lines} />
          <OrderTotals totals={order} totalLabel="Paid" />
        </section>
        <div className="grid content-start gap-8">
          <section aria-labelledby="ship-heading" className="grid gap-2">
            <h2 id="ship-heading" className="text-2xl font-semibold tracking-[-0.03em]">
              Going to
            </h2>
            <address className="whitespace-pre-line not-italic text-muted-foreground [overflow-wrap:anywhere]">
              {[order.shipTo.recipientName, ...addressLines(order.shipTo)].join("\n")}
            </address>
          </section>
          {children}
        </div>
      </div>
    </div>
  );
}

export function OrderHelp({ className }: { className: string }) {
  return (
    <Link href="/contact" className={cn("py-1 underline underline-offset-4", className)}>
      Get help with this order
    </Link>
  );
}
