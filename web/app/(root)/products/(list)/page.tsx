import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { ActiveFilters } from "@/components/products/ActiveFilters";
import { CategoryChips } from "@/components/products/CategoryChips";
import { FilterRail } from "@/components/products/FilterRail";
import { MobileFilters } from "@/components/products/MobileFilters";
import { ProductCard } from "@/components/products/ProductCard";
import { productGrid, ProductGridSkeleton } from "@/components/products/ProductGridSkeleton";
import { SortSelect } from "@/components/products/SortSelect";
import { Message } from "@/components/shared/Message";
import type { Category } from "@/lib/api/types";
import { optional } from "@/lib/api/answers";
import { getCategories, getFilterChoices, getProducts, getStoreSettings, hasDeals } from "@/lib/data/catalog";
import type { SearchParams } from "@/lib/paging";
import { activeFilterCount, canonicalProductsHref, clearedFilters, offeredOptions, parseProductFilters, productFiltersHref, sortOptions, type ProductFilters as Filters } from "@/lib/product-filters";
import { countOf, nounsOf } from "@/lib/storefront";
import { cn } from "@/lib/utils";

const pageSize = 24;

type Props = { searchParams: Promise<SearchParams> };

function pageTitle(filters: Filters, categories: Category[]): string {
  if (filters.q) return `Results for “${filters.q}”`;
  const names = categories.filter((c) => filters.categoryIds.includes(c.id)).map((c) => c.name);
  if (names.length > 0) return names.join(" and ");
  return filters.onSale ? "On sale" : "Everything";
}

// A department's own line, or the store's over everything it sells
function lineUnder(filters: Filters, categories: Category[], tagline: string | null): string | null {
  if (filters.q || filters.onSale || filters.categoryIds.length > 1) return null;
  const [id] = filters.categoryIds;
  return id ? (categories.find((c) => c.id === id)?.line ?? null) : tagline;
}

// Everything, or one of the store's departments. The other combinations an address can ask for never end, so their
// answers aren't kept.
async function isShelf({ categoryIds }: Filters): Promise<boolean> {
  const categories = await getCategories();
  return categoryIds.length < 2 && categoryIds.every((id) => categories.some((c) => c.id === id));
}

// One page of the list for these filters. Cached for the request, so the count above the list and the
// list itself share one call to the API.
const loadProducts = cache(async (href: string, filters: Filters) =>
  getProducts(
    {
      ...anyStock(filters),
      inStock: filters.inStock,
      sort: sortOptions[filters.sort].api,
      page: filters.page,
      pageSize,
    },
    { kept: filters.page === 1 && href === canonicalProductsHref(filters) && (await isShelf(filters)) },
  ),
);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const filters = parseProductFilters(await props.searchParams);
  return {
    title: pageTitle(filters, await getCategories()),
    alternates: { canonical: canonicalProductsHref(filters) },
  };
}

// One page for browsing, filtering and search. Everything it shows comes from the address.
export default async function ProductsPage(props: Props) {
  const searchParams = await props.searchParams;
  const filters = parseProductFilters(searchParams);
  const [categories, { storefront }, deals, everyChoice] = await Promise.all([
    getCategories(),
    getStoreSettings(),
    optional(hasDeals(), false),
    optional(isShelf(filters).then((kept) => getFilterChoices(filters.categoryIds, { kept })), { options: [], facts: [], prices: [] }),
  ]);
  const oneDepartment = filters.categoryIds.length === 1 || categories.length === 1;
  const choices = { ...everyChoice, options: offeredOptions(everyChoice.options, filters.options, oneDepartment) };
  const href = productFiltersHref(filters);
  const line = lineUnder(filters, categories, storefront.tagline);
  // A store with next to nothing in it has nothing to narrow down or sort
  const filterable = deals || activeFilterCount(filters) > 0 || [choices.options, choices.facts, choices.prices].some((list) => list.length > 0);

  return (
    <div className="container">
      <div className="grid gap-5 pb-4.5 pt-7 lg:flex lg:items-end lg:justify-between lg:gap-8 lg:pb-7.5 lg:pt-13">
        <div className="grid gap-3 lg:min-w-[30%]">
          <h1 className="text-h1 [overflow-wrap:anywhere]">{pageTitle(filters, categories)}</h1>
          {line && <p className="text-[17px] text-muted-foreground">{line}</p>}
        </div>
        <CategoryChips categories={categories} filters={filters} />
      </div>

      <div className={cn("grid gap-3.5", filterable && "lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-11")}>
        {filterable && (
          <>
            <aside aria-label="Filters" className="sticky top-19 -mx-5 max-h-[calc(100dvh-5rem)] overflow-y-auto px-5 pb-8 pt-1.5 [scrollbar-width:thin] max-lg:hidden">
              <FilterRail choices={choices} hasDeals={deals} filters={filters} />
            </aside>
            <MobileFilters choices={choices} hasDeals={deals} filters={filters} />
          </>
        )}

        <section id="products" aria-labelledby="products-heading" className="grid min-w-0 content-start gap-3 lg:gap-4">
          <h2 id="products-heading" className="sr-only">
            Products
          </h2>
          <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2.5">
            <p id="product-count" tabIndex={-1} className="text-[15px] text-muted-foreground" aria-live="polite">
              <Suspense key={href}>
                <ResultCount href={href} filters={filters} />
              </Suspense>
            </p>
            <ActiveFilters filters={filters} categories={categories} choices={choices} />
            {filterable && (
              <div className="ml-auto">
                <SortSelect filters={filters} />
              </div>
            )}
          </div>

          {/* The filters stay put while a new set of products loads */}
          <Suspense key={href} fallback={<ProductGridSkeleton />}>
            <ProductResults href={href} filters={filters} searchParams={searchParams} />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

async function ResultCount({ href, filters }: { href: string; filters: Filters }) {
  const [products, settings] = await Promise.all([loadProducts(href, filters), getStoreSettings()]);
  return countOf(products.totalCount, settings);
}

async function ProductResults({ href, filters, searchParams }: { href: string; filters: Filters; searchParams: SearchParams }) {
  const [products, settings] = await Promise.all([loadProducts(href, filters), getStoreSettings()]);

  if (products.items.length === 0) return <NothingFound filters={filters} pastTheEnd={products.totalCount > 0} />;

  // At the end of an in-stock list, offer the sold-out products too when there are some
  const lastPage = products.page >= products.totalPages;
  const withSoldOut = filters.inStock && lastPage ? await optional(getProducts({ ...anyStock(filters), pageSize: 1 }, { kept: false }), null) : null;
  const soldOutHidden = withSoldOut !== null && withSoldOut.totalCount > products.totalCount;

  return (
    <div className="grid gap-8">
      <ul className={productGrid}>
        {products.items.map((product, index) => (
          <li key={product.id}>
            <ProductCard product={product} lowStockThreshold={settings.lowStockThreshold} priority={index < 3} />
          </li>
        ))}
      </ul>
      {soldOutHidden && (
        <p className="text-center text-[15px] text-muted-foreground">
          That&apos;s everything in stock.{" "}
          <Link href={productFiltersHref({ ...filters, inStock: false, page: 1 })} className="text-foreground underline underline-offset-3">
            Show sold-out {nounsOf(settings).many} too
          </Link>
        </p>
      )}
      {products.totalPages > 1 && (
        <Pagination
          pathname="/products"
          searchParams={searchParams}
          page={products.page}
          totalPages={products.totalPages}
          totalCount={products.totalCount}
          pageSize={products.pageSize}
        />
      )}
    </div>
  );
}

// Why the list is empty, and the nearest way to something
function NothingFound({ filters, pastTheEnd }: { filters: Filters; pastTheEnd: boolean }) {
  const everything = { href: "/products", label: "See everything" };
  const { title, text, way } = pastTheEnd
    ? { title: "There's nothing on this page", text: "The list is shorter than this.", way: { href: productFiltersHref({ ...filters, page: 1 }), label: "Go to the first page" } }
    : activeFilterCount(filters) > 0
      ? { title: "Nothing matches all of that", text: "Take one filter off to see more.", way: { href: productFiltersHref(clearedFilters(filters)), label: "Clear the filters" } }
      : filters.q
        ? { title: `Nothing matches “${filters.q}”`, text: "Try another word.", way: everything }
        : { title: "Nothing here yet", text: "New things show up here first.", way: filters.categoryIds.length > 0 ? everything : null };

  return (
    <Message
      title={title}
      heading="h3"
      action={
        way && (
          <Button asChild size="pill">
            <Link href={way.href}>{way.label}</Link>
          </Button>
        )
      }
    >
      {text}
    </Message>
  );
}

// Every filter but the one for what's in stock
function anyStock(filters: Filters) {
  return {
    categoryIds: filters.categoryIds,
    options: filters.options,
    facts: filters.facts,
    search: filters.q,
    onDeal: filters.onSale,
    minPriceCents: filters.minCents,
    maxPriceCents: filters.maxCents,
  };
}
