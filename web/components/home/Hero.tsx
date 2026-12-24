import Link from "next/link";
import { ProductStage } from "@/components/products/ProductStage";
import { Button } from "@/components/ui/button";
import type { Product, StoreSettings } from "@/lib/api/types";
import type { HeroCopy } from "@/lib/storefront";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { HeroPhoto } from "./HeroPhoto";

type Props = {
  storefront: StoreSettings["storefront"];
  // The store's headline, line under it and button, from Theme and brand
  copy: HeroCopy;
  // The visitor's own choice of light or dark, when they've made one
  theme: Theme | undefined;
  // Up to three, which stand under the headline in a store without a photo
  products: Product[];
  hasDeals: boolean;
  // Along the bottom of the photo
  children?: React.ReactNode;
};

// The page's opening: the store's photo with the headline over it, or the headline over a few of its products.
// data-hero lets the header lie over it (globals.css).
export function Hero({ storefront, copy, theme, products, hasDeals, children }: Props) {
  // Long words are set smaller, so they end above the goods in the photo
  const long = copy.headline.length + (copy.highlight?.length ?? 0) > 60;
  const photo = storefront.heroImageUrl || storefront.heroImageDarkUrl || storefront.heroTallImageUrl || storefront.heroTallImageDarkUrl;

  return (
    <section
      aria-labelledby="hero-heading"
      data-hero
      className={cn(
        "relative isolate -mt-15 overflow-clip pb-5 lg:-mt-18",
        photo ? "lg:flex lg:min-h-[min(100svh,1000px)] lg:flex-col lg:pb-5.5" : ["pt-15 lg:pt-18", products.length === 0 && "grid min-h-[62svh] content-center"],
      )}
    >
      {photo && <HeroPhoto storefront={storefront} theme={theme} />}

      {/* The photo is as wide as the window and ends with the page's opening, so the room its goods need between the
          words and the strip follows the window's width */}
      <div
        className={cn(
          "container grid lg:justify-items-center lg:text-center",
          photo ? "max-lg:-mt-1.5 lg:pb-[max(min(30vw+2rem,28.25rem),32.5vw-1.125rem)] lg:pt-25" : "pt-10",
        )}
      >
        <h1 id="hero-heading" className={cn("[overflow-wrap:anywhere]", long ? "max-w-5xl text-h2" : "text-display")}>
          {copy.headline}
          {copy.highlight && (
            <>
              {" "}
              {!long && <br className="max-lg:hidden" />}
              {copy.highlight}
            </>
          )}
        </h1>
        {copy.text && <p className="mt-3.5 max-w-xl text-[17px] text-foreground/84 lg:mt-4 lg:text-balance lg:text-[18.5px]">{copy.text}</p>}
        {products.length > 0 ? (
          <div className="mt-5 flex gap-2.5 lg:mt-5.5">
            <Button asChild size="pill" className="max-sm:flex-1 max-sm:px-3.5">
              <Link href="/products">{copy.button}</Link>
            </Button>
            {hasDeals && (
              <Button asChild size="pill" variant="glass" className="max-sm:flex-1 max-sm:px-3.5">
                <Link href="/products?sale=1">See the sale</Link>
              </Button>
            )}
          </div>
        ) : (
          <p className="mt-3.5 text-[17px] text-muted-foreground lg:mt-4">Nothing here yet. New things show up here first.</p>
        )}
      </div>

      {!photo && products.length > 0 && (
        <ul className="container mt-6 flex items-end justify-center gap-2.5 lg:mt-7 lg:gap-4.5">
          {/* The first is the largest, and stands in the middle of three */}
          {products.map((product, i) => (
            <li key={product.id} className={cn("max-w-105 flex-1", products.length === 3 && ["order-2 max-w-125 flex-[1.3]", "order-1", "order-3"][i])}>
              <Link href={`/products/${product.id}`} className="group block rounded-card">
                <ProductStage
                  imageUrl={product.imageUrl}
                  light={product.light}
                  isCutOut={product.isCutOut}
                  alt={product.name}
                  sizes="(min-width: 1024px) 500px, 45vw"
                  priority
                  className={cn("aspect-square rounded-card lg:aspect-auto lg:h-[clamp(300px,100svh-530px,440px)]", product.isCutOut && "overflow-visible")}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {children && <div className={cn("mt-6.5", photo && "lg:mt-auto")}>{children}</div>}
    </section>
  );
}
