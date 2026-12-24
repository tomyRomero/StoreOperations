import type { Metadata } from "next";
import { Fragment } from "react";
import { DepartmentTiles } from "@/components/home/DepartmentTiles";
import { Hero } from "@/components/home/Hero";
import { NewsletterBand } from "@/components/home/NewsletterBand";
import { ProductRow } from "@/components/home/ProductRow";
import { ProductStrip } from "@/components/home/ProductStrip";
import { StorePromises } from "@/components/home/StorePromises";
import type { HomeSection, Product } from "@/lib/api/types";
import { getCategories, getDeals, getProducts, getStoreSettings } from "@/lib/data/catalog";
import { getPageTheme } from "@/lib/data/preview";
import { formatMoneyBrief } from "@/lib/money";
import { bySaving, stageProducts } from "@/lib/stage";
import { heroCopy, nounsOf } from "@/lib/storefront";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// The rows under the hero are the ones the store turned on in Theme and brand, in its order
export default async function Home() {
  const [categories, onSale, { items: newest }, settings, theme] = await Promise.all([
    getCategories(),
    getDeals(),
    getProducts({ sort: "newest", pageSize: 50 }),
    getStoreSettings(),
    getPageTheme(),
  ]);
  const { storefront, lowStockThreshold } = settings;
  const deals = onSale.toSorted(bySaving);

  // The newest of each department that can be bought, or just the newest where there's one department
  const inStock = newest.filter((product) => product.stock > 0);
  const firsts = inStock.filter((product, i) => inStock.findIndex((p) => p.categoryId === product.categoryId) === i);
  const strip = (firsts.length > 1 ? firsts : inStock).slice(0, 5);
  // What's new besides those, unless that would leave gaps
  const others = newest.filter((product) => !strip.includes(product));
  const justIn = (others.length < 4 ? newest : others).slice(0, 4);
  const under = storefront.underPriceCents;

  const sections: Record<HomeSection, () => React.ReactNode> = {
    // With a row of their own, the deals aren't repeated between the departments
    categories: () => <DepartmentTiles categories={categories} products={newest} deals={storefront.homeSections.includes("deals") ? [] : deals} settings={settings} />,
    deals: () => <ProductRow id="sale" title="On sale" href="/products?sale=1" products={deals} lowStockThreshold={lowStockThreshold} />,
    new_in: () => <ProductRow id="new" title="Just in" href="/products" products={justIn} lowStockThreshold={lowStockThreshold} />,
    under_price: () => under !== null && <UnderPrice cents={under} seen={[...strip, ...justIn]} lowStockThreshold={lowStockThreshold} />,
    newsletter: () => <NewsletterBand many={nounsOf(settings).many} />,
  };

  return (
    <>
      <Hero
        storefront={storefront}
        copy={heroCopy(settings)}
        theme={theme}
        products={stageProducts(deals, newest)}
        hasDeals={deals.length > 0}
      >
        {strip.length > 0 && <ProductStrip products={strip} />}
      </Hero>
      {storefront.homeSections.map((section) => (
        <Fragment key={section}>{sections[section]()}</Fragment>
      ))}
      <StorePromises settings={settings} />
    </>
  );
}

// The newest that cost less, the ones the page hasn't shown yet first. Without a new one there's no row.
async function UnderPrice({ cents, seen, lowStockThreshold }: { cents: number; seen: Product[]; lowStockThreshold: number }) {
  const { items } = await getProducts({ sort: "newest", maxPriceCents: cents - 1, inStock: true, pageSize: 12 });
  const shown = (product: Product) => seen.some((other) => other.id === product.id);
  if (items.every(shown)) return null;
  return (
    <ProductRow
      id="under"
      title={`Under ${formatMoneyBrief(cents)}`}
      href={`/products?max=${cents / 100}`}
      products={[...items.filter((p) => !shown(p)), ...items.filter(shown)]}
      lowStockThreshold={lowStockThreshold}
    />
  );
}
