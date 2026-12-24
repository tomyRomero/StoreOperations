"use client";

import type { ProductDetail } from "@/lib/api/types";
import { formatMoneyBrief, startingPrice } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useVariant } from "./use-variant";

// What the pick costs, or starts at while something is still to choose. Read out again when another pick changes it.
export function ProductPrice({ product }: { product: ProductDetail }) {
  const offer = useVariant(product);
  const regular = offer.compareAtPriceCents;

  return (
    <p aria-live="polite" className="flex flex-wrap items-baseline gap-x-3 text-[26px] leading-tight tabular-nums">
      {regular !== null && <span className="sr-only">Was {formatMoneyBrief(regular)}, now </span>}
      <span className={cn("font-medium", regular !== null && "text-sale")}>{startingPrice(offer)}</span>
      {regular !== null && (
        <>
          <s aria-hidden className="text-muted-foreground">
            {formatMoneyBrief(regular)}
          </s>
          {product.dealDescription && <span className="text-base font-medium text-sale">{product.dealDescription}</span>}
        </>
      )}
    </p>
  );
}
