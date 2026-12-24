"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Panel } from "@/components/admin/Panel";
import { Thumb } from "@/components/admin/Thumb";
import type { AdminOrder, OrderLine } from "@/lib/api/types";
import { plural } from "@/lib/format";
import { formatMoneyBrief } from "@/lib/money";
import { forgetPacking, usePacking } from "@/lib/packing";
import { cn } from "@/lib/utils";

const row = "flex w-full items-center gap-4 border-t px-5 py-3 phone:gap-3 phone:px-4";

// What an order holds. Until it ships each line can be ticked off as it goes into the box. `children` is what it came to.
export function OrderItems({ order, children }: { order: AdminOrder; children: React.ReactNode }) {
  const { orderNumber, lines } = order;
  const { packed, toggle } = usePacking(orderNumber);
  const packs = order.status === "pending";
  const items = lines.reduce((sum, line) => sum + line.quantity, 0);
  const inBox = lines.reduce((sum, line) => sum + (packed.includes(line.variantId) ? line.quantity : 0), 0);

  useEffect(() => {
    if (!packs) forgetPacking(orderNumber);
  }, [packs, orderNumber]);

  if (!packs) {
    return (
      <Panel title={plural(items, "item")}>
        <ul>
          {lines.map((line) => (
            <li key={line.variantId} className={row}>
              <LineContent line={line} href={`/admin/products/${line.productId}`} />
            </li>
          ))}
        </ul>
        {children}
      </Panel>
    );
  }

  return (
    <Panel
      title={`Pack ${plural(items, "item")}`}
      aside={
        <p className="flex items-center gap-2.5 text-[14.5px] text-muted-foreground">
          <span aria-hidden className="h-1.5 w-30 overflow-hidden rounded-full bg-foreground/12 phone:hidden">
            <span className="block h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${(inBox / items) * 100}%` }} />
          </span>
          <span aria-live="polite" className="tabular-nums">
            {inBox === items ? "All in the box" : `${inBox} of ${items} in the box`}
          </span>
        </p>
      }
    >
      <ul>
        {lines.map((line) => (
          <li key={line.variantId}>
            <label className={cn(row, "group relative hover:bg-muted/50 has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-ring")}>
              <input type="checkbox" checked={packed.includes(line.variantId)} onChange={() => toggle(line.variantId)} className="absolute inset-0 cursor-pointer opacity-0" />
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-[9px] border-[1.5px] border-input text-transparent group-has-checked:border-[#0f7a55] group-has-checked:bg-[#0f7a55] group-has-checked:text-white phone:order-last"
              >
                <Check className="size-4" strokeWidth={3} />
              </span>
              <LineContent line={line} className="group-has-checked:opacity-55" />
            </label>
          </li>
        ))}
      </ul>
      {children}
    </Panel>
  );
}

function LineContent({ line, href, className }: { line: OrderLine; href?: string; className?: string }) {
  return (
    <>
      <Thumb photo={line} size={74} className={cn("rounded-xl phone:size-15!", className)} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {href ? (
          <Link href={href} className="inline-block py-0.5 text-base font-medium underline-offset-3 hover:underline">
            {line.name}
          </Link>
        ) : (
          <span className="text-base font-medium">{line.name}</span>
        )}
        {line.variantName && <span className="block text-muted-foreground">{line.variantName}</span>}
      </span>
      <span className="tabular-nums phone:hidden">
        <span className="sr-only">Price </span>
        {formatMoneyBrief(line.unitPriceCents)}
      </span>
      <span className={cn("min-w-11.5 whitespace-nowrap text-right text-base font-semibold tabular-nums phone:min-w-0", line.quantity > 1 && "text-warning")}>
        <span aria-hidden>× </span>
        <span className="sr-only">Quantity </span>
        {line.quantity}
      </span>
    </>
  );
}
