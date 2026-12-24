import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductRow } from "@/components/home/ProductRow";
import { ProductNotes } from "@/components/products/ProductNotes";
import { ProductOptions } from "@/components/products/ProductOptions";
import { ProductPrice } from "@/components/products/ProductPrice";
import { ProductPurchase } from "@/components/products/ProductPurchase";
import { ProductShowcase } from "@/components/products/ProductShowcase";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { optional } from "@/lib/api/answers";
import type { ProductDetail } from "@/lib/api/types";
import { getProduct, getProducts, getRelatedProducts, getStoreSettings } from "@/lib/data/catalog";
import { idIn } from "@/lib/paging";
import { siteUrl } from "@/lib/site";
import { paragraphs } from "@/lib/storefront";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ id: string }> };

// Null for anything that isn't a product in the store, archived ones included
async function productFor(props: Props): Promise<ProductDetail | null> {
  const id = idIn((await props.params).id);
  return id ? getProduct(id) : null;
}

// The tab title, the search snippet and the link preview's picture
export async function generateMetadata(props: Props): Promise<Metadata> {
  const product = await productFor(props);
  if (!product) return { title: "Product not found" };
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/products/${product.id}` },
    openGraph: { title: product.name, description: product.description, images: [{ url: product.imageUrl, alt: product.name }] },
  };
}

// Related products stream in below, so they never hold the page up
export default async function ProductPage(props: Props) {
  const [product, settings] = await Promise.all([productFor(props), getStoreSettings()]);
  if (!product) notFound();

  // What search engines show next to the result: the price and whether it's in stock
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: siteUrl && new URL(product.imageUrl, siteUrl).href,
    category: product.categoryName,
    offers: {
      "@type": "Offer",
      url: siteUrl && new URL(`/products/${product.id}`, siteUrl).href,
      price: (product.priceCents / 100).toFixed(2),
      priceCurrency: "USD",
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  // A long description would push the price and the button off the screen, so it's read further down
  const words = paragraphs(product.description);
  const long = product.summary !== null && product.description.length > 240;

  return (
    <>
      <script
        type="application/ld+json"
        // Escaped so a product name can never close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />

      <div className="container">
        <Breadcrumbs
          className="py-2 lg:pb-3.5 lg:pt-4"
          items={[
            { label: "Shop", href: "/products" },
            { label: product.categoryName, href: `/products?category=${product.categoryId}` },
          ]}
        />

        {/* On a phone everything is one column, so the button can stay on the screen all the way down it */}
        <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] lg:items-start lg:gap-x-16">
          <ProductShowcase product={product} />

          <div className="max-lg:contents">
            <h1
              className={cn(
                "mt-6 font-semibold tracking-[-0.045em] [overflow-wrap:anywhere] lg:mt-0",
                // A long name steps down, so the price stays in sight
                product.name.length > 40 ? "text-[clamp(1.75rem,2.8vw,2.5rem)]/[1.08]" : "text-[clamp(2.25rem,3.7vw,3.375rem)]/[1.02]",
              )}
            >
              {product.name}
            </h1>
            <div className="mt-2.5 lg:mt-3.5">
              <ProductPrice product={product} />
            </div>
            <div className="mt-3 grid max-w-[44ch] gap-3 text-[17px] text-muted-foreground lg:mt-4">
              {long ? <p>{product.summary}</p> : words.map((text, i) => <p key={i}>{text}</p>)}
            </div>
            <div className="mt-5 grid gap-5 empty:hidden lg:mt-6 lg:gap-6">
              <ProductOptions product={product} />
            </div>
            <ProductPurchase product={product} />
            <div className="mt-6">
              <ProductNotes product={product} settings={settings} />
            </div>
          </div>

          {(long || product.facts.length > 0) && (
            <section aria-labelledby="details-heading" className="grid gap-4.5 pt-14 lg:col-span-2 lg:grid-cols-[1fr_2fr] lg:gap-10 lg:pt-20">
              <h2 id="details-heading" className="text-h2">
                Details
              </h2>
              <div className="grid content-start gap-8">
                {long && <div className="grid max-w-[65ch] gap-3 text-[17px] text-muted-foreground">{words.map((text, i) => <p key={i}>{text}</p>)}</div>}
                {product.facts.length > 0 && (
                  <dl className="grid gap-x-14 lg:grid-cols-2">
                    {product.facts.map(({ name, value }) => (
                      <div key={name} className="flex justify-between gap-5 border-t py-3.5">
                        <dt className="text-muted-foreground">{name}</dt>
                        <dd className="text-right font-medium [overflow-wrap:anywhere]">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      <Suspense>
        <RelatedProducts product={product} lowStockThreshold={settings.lowStockThreshold} />
      </Suspense>
    </>
  );
}

async function RelatedProducts({ product, lowStockThreshold }: { product: ProductDetail; lowStockThreshold: number }) {
  const [related, newest] = await Promise.all([
    optional(getRelatedProducts(product.id), []),
    // The newest fill the row when the department has too few
    optional(getProducts({ sort: "newest", inStock: true, pageSize: 8 }), null),
  ]);
  const others = newest?.items.filter((other) => other.id !== product.id && !related.some((r) => r.id === other.id)) ?? [];
  return <ProductRow id="related" title="You may also like" href="/products" products={[...related, ...others].slice(0, 4)} lowStockThreshold={lowStockThreshold} />;
}
