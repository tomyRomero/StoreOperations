import Link from "next/link";
import { ProductStage } from "@/components/products/ProductStage";
import { QuickAddButton } from "@/components/products/QuickAddButton";
import type { Product } from "@/lib/api/types";
import { formatMoneyBrief, startingPrice } from "@/lib/money";

// One product after another on a single line, each with its price and quick button: a glass bar on a large
// screen, cards to swipe through on a phone. A small laptop has room for four.
export function ProductStrip({ products }: { products: Product[] }) {
  return (
    <section aria-label="New in each department" className="lg:container">
      <ul
        className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-auto lg:max-w-[calc(var(--count)*16.4rem)] lg:snap-none lg:gap-0 lg:overflow-visible lg:rounded-[min(var(--card-radius)+2px,24px)] lg:border lg:bg-glass lg:px-0 lg:backdrop-blur-[28px] lg:backdrop-saturate-140"
        style={{ "--count": products.length } as React.CSSProperties}
      >
        {products.map((product) => (
          <li
            key={product.id}
            className="group relative flex w-[262px] shrink-0 snap-center items-center gap-2 rounded-card border bg-card p-2.5 pl-2 lg:gap-3 lg:pr-3 before:absolute before:inset-y-4.5 before:left-0 before:hidden before:w-px before:bg-border lg:w-auto lg:min-w-0 lg:flex-1 lg:shrink lg:border-0 lg:bg-transparent lg:not-first:before:block lg:max-xl:nth-5:hidden"
          >
            <Link href={`/products/${product.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl">
              <ProductStage imageUrl={product.imageUrl} light={null} isCutOut={product.isCutOut} sizes="52px" className="size-13 shrink-0 rounded-xl" />
              <span className="min-w-0 text-[15px] leading-[1.3]">
                <span className="line-clamp-2 font-medium tracking-[-0.015em]">{product.name}</span>
                <span className="block text-muted-foreground tabular-nums">
                  {startingPrice(product)}
                  {product.compareAtPriceCents !== null && (
                    <>
                      <span className="sr-only">, was </span> <s>{formatMoneyBrief(product.compareAtPriceCents)}</s>
                    </>
                  )}
                </span>
              </span>
            </Link>
            <QuickAddButton product={product} className="size-9 max-lg:size-11" />
          </li>
        ))}
      </ul>
    </section>
  );
}
