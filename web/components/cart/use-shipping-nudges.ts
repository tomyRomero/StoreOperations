"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/browser";
import type { Product } from "@/lib/api/types";
import { toFreeShipping, type ShippingSettings } from "@/lib/cart";
import { useCart } from "./CartProvider";

// Products that would each take the bag past free shipping, whichever variant is picked: in stock, cheapest first,
// and not already in the bag. Empty once it ships free.
export function useShippingNudges(shipping: ShippingSettings, count: number): Product[] {
  const { cart } = useCart();
  const missing = toFreeShipping(cart?.subtotalCents ?? 0, shipping);
  const [found, setFound] = useState<Product[]>([]);

  useEffect(() => {
    if (!missing) return;
    let stale = false;
    void api
      // The API also counts products with just one variant that dear, so more are asked for than are shown
      .GET("/api/products", { params: { query: { minPriceCents: missing, inStock: true, sort: "cheapest", pageSize: 24 } } })
      .then(({ data }) => {
        if (!stale) setFound(data?.items ?? []);
      });
    return () => {
      stale = true;
    };
  }, [missing]);

  // Until a new answer arrives, the last one still holds whatever is priced high enough
  if (!missing) return [];
  return found.filter((product) => product.priceCents >= missing && !cart?.lines.some((line) => line.productId === product.id)).slice(0, count);
}
