import type { AdminProductSummary } from "./api/types";

export type Stock = { level: "sold_out" | "low" | "in_stock"; text: string; detail?: string };

// A product's stock in words, judged variant by variant as the list's stock filter does: one size that's out makes
// the product one to restock, however many of the others are left
export function stockOf({ stock, variantCount, lowVariantCount, soldOutVariantCount }: AdminProductSummary): Stock {
  if (soldOutVariantCount === variantCount) return { level: "sold_out", text: "Sold out" };
  const text = stock.toLocaleString("en-US");
  if (lowVariantCount === 0) return { level: "in_stock", text };
  if (variantCount === 1) return { level: "low", text: `${text} left` };
  const detail =
    soldOutVariantCount > 0
      ? `${soldOutVariantCount} of ${variantCount} variants sold out`
      : lowVariantCount === variantCount
        ? "Every variant low"
        : `${lowVariantCount} of ${variantCount} variants low`;
  return { level: "low", text: `${text} left`, detail };
}

// The whole store's in a sentence: "20 in the store, 3 running low, 1 sold out"
export function storeStock({ active, low, soldOut }: { active: number; low: number; soldOut: number }): string {
  return [`${active.toLocaleString("en-US")} in the store`, low > 0 && `${low} running low`, soldOut > 0 && `${soldOut} sold out`].filter(Boolean).join(", ");
}
