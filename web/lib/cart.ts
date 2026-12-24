import type { Cart, CartLine } from "./api/types";

export const emptyCart: Cart = { lines: [], itemCount: 0, subtotalCents: 0, canCheckout: false };

// Sold out or no longer sold: it stays in the bag to be seen, and counts toward nothing
export function isGone({ issue }: Pick<CartLine, "issue">): boolean {
  return issue === "unavailable" || issue === "out_of_stock";
}

// The cart as it will look once a quantity changes (0 removes the line). Shown straight away, until
// the API's answer replaces it.
export function withQuantity(cart: Cart, variantId: number, quantity: number): Cart {
  const lines = cart.lines
    .map((line) => (line.variantId === variantId ? { ...line, quantity, lineTotalCents: line.priceCents * quantity } : line))
    .filter((line) => line.quantity > 0);
  const counted = lines.filter((line) => !isGone(line));
  return {
    ...cart,
    lines,
    itemCount: counted.reduce((sum, line) => sum + line.quantity, 0),
    subtotalCents: counted.reduce((sum, line) => sum + line.lineTotalCents, 0),
  };
}

// A line in words, for a message or a screen reader: "Cable sweater, Oat, M"
export function lineTitle({ name, variantName }: Pick<CartLine, "name" | "variantName">): string {
  return variantName ? `${name}, ${variantName}` : name;
}

export function countOfItems(count: number): string {
  return count === 1 ? "1 item" : `${count} items`;
}

// The two Store settings the cart needs
export type ShippingSettings = { shippingFlatRateCents: number; freeShippingThresholdCents: number | null };

// What shipping will cost this cart, from Store settings: 0 when it's free
export function shippingFor(subtotalCents: number, settings: ShippingSettings): number {
  if (settings.freeShippingThresholdCents !== null && subtotalCents >= settings.freeShippingThresholdCents) return 0;
  return settings.shippingFlatRateCents;
}

// The bag's sums before the address adds the tax
export function bagTotals(subtotalCents: number, settings: ShippingSettings) {
  const shippingCents = shippingFor(subtotalCents, settings);
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

// How much more the cart needs for free shipping, 0 once it ships free. Null when the store has no
// threshold, or ships everything free anyway.
export function toFreeShipping(subtotalCents: number, settings: ShippingSettings): number | null {
  if (settings.freeShippingThresholdCents === null || settings.shippingFlatRateCents === 0) return null;
  return Math.max(0, settings.freeShippingThresholdCents - subtotalCents);
}

// What the sale prices take off the regular ones, across the cart
export function cartSavings(cart: Cart): number {
  return cart.lines
    .filter((line) => !isGone(line))
    .reduce((sum, line) => sum + Math.max(0, (line.compareAtPriceCents ?? line.priceCents) - line.priceCents) * line.quantity, 0);
}
