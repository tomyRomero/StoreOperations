"use client";

import Link from "next/link";
import { ProductCard } from "@/components/products/ProductCard";
import { ProductThumb } from "@/components/products/ProductThumb";
import { QuickAddButton } from "@/components/products/QuickAddButton";
import type { ShippingSettings } from "@/lib/cart";
import { formatMoneyBrief, startingPrice } from "@/lib/money";
import { useShippingNudges } from "./use-shipping-nudges";

// The cheapest of them, at the foot of the panel's lines
export function ShippingNudge({ shipping, onNavigate }: { shipping: ShippingSettings; onNavigate: () => void }) {
  const [product] = useShippingNudges(shipping, 1);
  if (!product) return null;

  return (
    <div className="mt-auto pt-3.5">
      <div className="flex items-center gap-3.5 rounded-[min(var(--card-radius),18px)] bg-surface-3 p-3 text-[15px] leading-snug">
        <ProductThumb imageUrl={product.imageUrl} light={product.light} isCutOut={product.isCutOut} sizes="60px" className="size-15 [--light-gain:0]" />
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <Link href={`/products/${product.id}`} onClick={onNavigate} className="inline-block py-0.5 hover:underline">
            {product.name}, {startingPrice(product).toLowerCase()}
          </Link>
          <p className="text-balance text-muted-foreground">Add it and the order ships free</p>
        </div>
        <QuickAddButton product={product} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

// A row of them under the bag's page
export function ShippingNudges({ shipping, lowStockThreshold }: { shipping: ShippingSettings; lowStockThreshold: number }) {
  const products = useShippingNudges(shipping, 4);
  if (products.length === 0 || !shipping.freeShippingThresholdCents) return null;

  return (
    <section aria-labelledby="nudges-heading" className="pt-15 lg:pt-24">
      <div className="mb-4.5 grid gap-2 lg:mb-6.5">
        <h2 id="nudges-heading" className="text-h2">
          Add one, ship free
        </h2>
        <p className="text-muted-foreground">Any of these takes the bag to {formatMoneyBrief(shipping.freeShippingThresholdCents)} or more</p>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} lowStockThreshold={lowStockThreshold} />
          </li>
        ))}
      </ul>
    </section>
  );
}
