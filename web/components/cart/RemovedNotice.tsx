"use client";

import { useId } from "react";
import { lineTitle } from "@/lib/cart";
import { useCart } from "./CartProvider";

// In the bag where the line was, not a toast: a toast sits outside the bag's panel, where nothing can be
// reached while the panel is open. The button that removed the line is gone, so Undo takes the focus and
// says what happened.
export function RemovedNotice() {
  const { lastRemoved, undoRemove } = useCart();
  const said = useId();
  if (!lastRemoved) return null;

  return (
    <p key={lastRemoved.line.variantId} className="flex items-center justify-between gap-4 py-3 text-[15px]">
      <span id={said} className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">
        Removed {lineTitle(lastRemoved.line)}
      </span>
      <button type="button" autoFocus aria-describedby={said} onClick={() => void undoRemove()} className="shrink-0 py-1 font-medium underline underline-offset-3">
        Undo
      </button>
    </p>
  );
}
