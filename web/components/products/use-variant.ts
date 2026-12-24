"use client";

import { useSearchParams } from "next/navigation";
import type { ProductDetail } from "@/lib/api/types";
import { choiceIn, offerOf } from "@/lib/variants";

// The variant on show, what is still to choose in it, and its price and stock. Only the address holds the pick, so
// the photo, the price and the button always agree, and a link to a variant opens on it.
export function useVariant(product: ProductDetail) {
  const choice = choiceIn(product, useSearchParams());
  return { ...choice, ...offerOf(product, choice) };
}
