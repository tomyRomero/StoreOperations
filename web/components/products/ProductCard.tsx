import Link from "next/link";
import type { Product } from "@/lib/api/types";
import { formatMoneyBrief, savingOf, startingPrice } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ProductStage } from "./ProductStage";
import { QuickAddButton } from "./QuickAddButton";
import { Swatch } from "./Swatch";

type Props = {
  product: Product;
  // From Store settings: at or below it the card says how many are left
  lowStockThreshold: number;
  // For the first row of a list, which is likely the largest image on screen when the page opens
  priority?: boolean;
  // Given about half the page instead of a quarter
  wide?: boolean;
};

// The most colors a card shows; the rest are a number
const mostColors = 5;

// The name's link is stretched over the whole card. The quick button sits on top of it, outside the link,
// so there's never a button inside a link.
export function ProductCard({ product, lowStockThreshold, priority = false, wide = false }: Props) {
  const regular = product.compareAtPriceCents;
  const colors = product.options.find((option) => option.values.some((value) => value.swatch))?.values ?? [];
  const flag = flagFor(product, lowStockThreshold);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border bg-card has-[h3_a:focus-visible]:outline-3 has-[h3_a:focus-visible]:outline-offset-3 has-[h3_a:focus-visible]:outline-ring">
      <ProductStage
        imageUrl={product.imageUrl}
        light={product.light}
        isCutOut={product.isCutOut}
        sizes={wide ? "(min-width: 768px) 50vw, 92vw" : "(min-width: 1280px) 330px, (min-width: 768px) 30vw, 46vw"}
        priority={priority}
        // On a phone the flag is as wide as most goods, so they stand below it
        className={cn("aspect-(--card-aspect,1/1.02) w-full p-2.5 lg:p-5", flag && "max-lg:pt-9")}
      />

      <div className={cn("flex flex-1 flex-col gap-0.5 px-3.5 pb-2 max-lg:justify-between lg:pb-4 lg:pl-5 lg:pr-18", product.isCutOut ? "pt-0.5" : "pt-3 lg:pt-3.5")}>
        <h3 className="font-sans text-[15.5px] font-medium leading-[1.3] tracking-[-0.01em] [overflow-wrap:anywhere] lg:text-base">
          <Link href={`/products/${product.id}`} className="outline-none after:absolute after:inset-0">
            <span className="line-clamp-3">{product.name}</span>
          </Link>
        </h3>
        <p className="flex min-h-11 flex-wrap content-center items-center gap-x-2 pr-11.5 font-medium leading-snug tabular-nums lg:min-h-0 lg:pr-0">
          {regular !== null && <span className="sr-only">Was {formatMoneyBrief(regular)}, now </span>}
          <span className={cn(regular !== null && "text-sale")}>{startingPrice(product)}</span>
          {regular !== null && (
            <s aria-hidden className="font-normal text-muted-foreground">
              {formatMoneyBrief(regular)}
            </s>
          )}
        </p>
      </div>

      {flag && (
        <p className={cn("absolute left-3 top-3 rounded-full border bg-card/92 px-2.5 py-0.5 text-sm font-medium lg:left-4 lg:top-3.5", flag.color)}>{flag.text}</p>
      )}
      {colors.length > 0 && (
        <p className={cn("absolute flex items-center gap-1.5 text-[13px] leading-none text-muted-foreground max-lg:sr-only", product.isCutOut ? "right-4 top-5" : "right-3 top-3.5 rounded-full bg-card/92 p-2")}>
          <span className="sr-only">Comes in {colors.map((color) => color.name).join(", ")}</span>
          {colors.slice(0, mostColors).map((color) => (
            <Swatch key={color.name} color={color.swatch} className="size-3" />
          ))}
          {colors.length > mostColors && <span aria-hidden>+{colors.length - mostColors}</span>}
        </p>
      )}
      <QuickAddButton product={product} className="absolute bottom-2 right-2 size-11 lg:bottom-4.5 lg:right-4 lg:size-10" />
    </article>
  );
}

// The one thing worth saying before the name: it's gone, it's nearly gone, or it's cheaper than it was
function flagFor(product: Product, lowStockThreshold: number): { text: string; color?: string } | null {
  if (product.stock <= 0) return { text: "Sold out" };
  if (product.stock <= lowStockThreshold) return { text: `Only ${product.stock} left`, color: "text-warning" };
  if (!product.onDeal) return null;
  const saving = savingOf(product);
  return { text: saving > 0 ? `${saving}% off` : "On sale", color: "text-sale" };
}
