"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ProductThumb } from "@/components/products/ProductThumb";
import { QuantityStepper } from "@/components/shared/QuantityStepper";
import type { CartLine } from "@/lib/api/types";
import { isGone, lineTitle } from "@/lib/cart";
import { formatMoneyBrief } from "@/lib/money";
import { cn } from "@/lib/utils";
import { issueMessage, useCart } from "./CartProvider";
import { bagPicture, bagRow } from "./CartSkeleton";

type Props = {
  line: CartLine;
  size: "sm" | "lg";
  // Just added, or put back: it glows for a moment and takes the focus
  highlighted: boolean;
  // Following the product link from the panel closes it
  onNavigate?: () => void;
};

const quiet = "text-[15px] text-muted-foreground";
const textButton = "py-1 underline underline-offset-3";

// A line the store can't sell as it is says why, with a one-tap fix
export function CartLineItem({ line, size, highlighted, onNavigate }: Props) {
  const cart = useCart();
  const [busy, setBusy] = useState(false);
  const name = useRef<HTMLAnchorElement>(null);
  const large = size === "lg";
  const href = `/products/${line.productId}?variant=${line.variantId}`;
  const regular = line.compareAtPriceCents !== null && line.compareAtPriceCents > line.priceCents ? line.compareAtPriceCents : null;
  const gone = isGone(line);

  useEffect(() => {
    if (!highlighted) return;
    name.current?.focus({ preventScroll: true });
    name.current?.closest("li")?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  const change = async (quantity: number) => {
    setBusy(true);
    await cart.setQuantity(line.variantId, quantity);
    setBusy(false);
  };

  // The name's row is two lines tall from the start, so a second one of something doesn't push the rest down
  return (
    <li className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto]", large ? bagRow : "gap-x-4 border-b py-4", highlighted && "animate-highlight")}>
      <Link href={href} onClick={onNavigate} tabIndex={-1} aria-hidden className="row-span-2">
        <ProductThumb
          imageUrl={line.imageUrl}
          light={line.light}
          isCutOut={line.isCutOut}
          sizes={large ? "132px" : "92px"}
          className={cn(large ? [bagPicture, "sm:p-2"] : "size-23 rounded-[min(var(--card-radius),18px)]", gone && "opacity-50")}
        />
      </Link>

      <div className="min-h-12 min-w-0 [overflow-wrap:anywhere]">
        <Link ref={name} href={href} onClick={onNavigate} className={cn("inline-block font-medium hover:underline", large && "sm:text-lg")}>
          {line.name}
        </Link>
        {line.variantName && <p className={quiet}>{line.variantName}</p>}
      </div>

      <div className="text-right tabular-nums">
        {regular !== null && <span className="sr-only">Was {formatMoneyBrief(regular * line.quantity)}, now </span>}
        <p className={cn("font-medium", large && "sm:text-lg", regular !== null && "text-sale", gone && "text-muted-foreground")}>
          {regular !== null && (
            <s aria-hidden className="mr-2 font-normal text-muted-foreground">
              {formatMoneyBrief(regular * line.quantity)}
            </s>
          )}
          {formatMoneyBrief(line.lineTotalCents)}
        </p>
        {line.quantity > 1 && <p className={quiet}>{formatMoneyBrief(line.priceCents)} each</p>}
      </div>

      <div className="col-span-2 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        {line.issue && <p className="text-[15px] font-medium text-warning">{issueMessage(line)}</p>}
        {line.issue === "not_enough_stock" && (
          <>
            <button type="button" onClick={() => void change(line.stock).then(() => name.current?.focus())} disabled={busy} className={cn(textButton, "text-[15px] font-medium")}>
              Take {line.stock}
            </button>
            {/* The count goes on the next row */}
            <span className="basis-full" />
          </>
        )}
        {!gone && (
          <QuantityStepper
            value={line.quantity}
            onChange={change}
            max={Math.min(Math.max(line.stock, 1), 99)}
            disabled={busy}
            size="sm"
            label={`Quantity of ${lineTitle(line)}`}
          />
        )}
        <button type="button" onClick={() => void cart.remove(line.variantId)} disabled={busy} className={cn(quiet, textButton, "hover:text-foreground")}>
          Remove<span className="sr-only"> {lineTitle(line)}</span>
        </button>
      </div>
    </li>
  );
}
