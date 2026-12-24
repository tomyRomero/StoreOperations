"use client";

import { ChevronDown } from "lucide-react";
import { bagColumns } from "../cart/CartSkeleton";
import { EmptyCart } from "../cart/EmptyCart";
import { issueMessage, useCart } from "../cart/CartProvider";
import { ErrorState } from "../shared/ErrorState";
import { Skeleton } from "../ui/skeleton";
import { OrderLines, OrderTotals } from "./OrderLines";
import type { Checkout as Quote } from "@/lib/api/types";
import { bagTotals, countOfItems, isGone, type ShippingSettings } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  shipping: ShippingSettings;
  // What the API will charge, once it's known. Until then the summary is the bag's, before tax.
  quote?: Quote | null;
  // The two steps
  children: React.ReactNode;
};

// Checkout's page: the steps in one column, and what's being bought beside them. On phones that folds away
// on top, with the total on show.
export function CheckoutFrame({ shipping, quote, children }: Props) {
  const { cart, loadFailed, refresh } = useCart();
  if (!quote && cart?.lines.length === 0) {
    return (
      <>
        <h1 className="sr-only">Check out</h1>
        <EmptyCart />
      </>
    );
  }

  const lines = quote?.lines ?? cart?.lines.map((line) => ({ ...line, gone: isGone(line) ? issueMessage(line) : undefined }));
  const totals = quote ?? (cart && bagTotals(cart.subtotalCents, shipping));
  const count = quote ? quote.lines.reduce((sum, line) => sum + line.quantity, 0) : cart?.itemCount;
  const title = count === undefined ? undefined : countOfItems(count);

  const summary = lines && totals ? (
    <div className="grid gap-4">
      <OrderLines lines={lines} compact />
      <OrderTotals totals={totals} />
    </div>
  ) : loadFailed ? (
    <ErrorState title="We couldn't load your bag" onRetry={() => void refresh()} className="lg:py-12" />
  ) : (
    <div className="grid gap-3" role="status" aria-busy="true" aria-label="Loading your order">
      <Skeleton className="h-17 rounded-field" />
      <Skeleton className="h-17 rounded-field" />
      <Skeleton className="h-30 rounded-field" />
    </div>
  );

  return (
    <div className={cn(bagColumns, "gap-6")}>
      <details className="group/fold rounded-field border bg-card lg:hidden">
        <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2 px-4 font-medium [&::-webkit-details-marker]:hidden">
          {title ?? "Your order"}
          <span className="ml-auto tabular-nums">
            {totals && formatMoney(totals.totalCents)}
            {!quote && totals && <span className="sr-only"> before tax</span>}
          </span>
          <ChevronDown className="size-4.5 transition-transform group-open/fold:rotate-180" aria-hidden />
        </summary>
        <div className="px-4 pb-4">{summary}</div>
      </details>

      <div className="min-w-0">
        <h1 className="mb-5 text-[36px] font-semibold leading-none tracking-[-0.045em] lg:mb-7 lg:text-[44px]">Check out</h1>
        {children}
      </div>

      <aside aria-labelledby="order-heading" className="rounded-card border bg-card p-6.5 pt-6 max-lg:hidden lg:sticky lg:top-6">
        <h2 id="order-heading" className="mb-1.5 text-h3">
          {title ?? "Your order"}
        </h2>
        {summary}
      </aside>
    </div>
  );
}
