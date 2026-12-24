import type { Checkout } from "./api/types";
import { formatMoney } from "./money";

// What to tell the shopper when the quote is no longer the one they're looking at, or null when it still is
export function quoteChange(shown: Checkout, latest: Checkout): string | null {
  if (latest.totalCents !== shown.totalCents) return `Your total is now ${formatMoney(latest.totalCents)}. Check your order, then pay.`;
  return JSON.stringify(latest) === JSON.stringify(shown) ? null : "Your order changed. Check it, then pay.";
}
