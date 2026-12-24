import Link from "next/link";
import { ProductRow } from "@/components/home/ProductRow";
import { Button } from "@/components/ui/button";
import { optional } from "@/lib/api/answers";
import { getProducts, getStoreSettings } from "@/lib/data/catalog";
import { nounsOf } from "@/lib/storefront";

const link = "py-1 underline underline-offset-3";

export default async function NotFound() {
  const [newest, settings] = await Promise.all([optional(getProducts({ sort: "newest", pageSize: 4 }), null), getStoreSettings()]);
  const { many } = nounsOf(settings);

  return (
    <>
      <section aria-labelledby="not-found-heading" className="container grid justify-items-center pt-12 text-center lg:pt-24">
        <h1 id="not-found-heading" className="text-h1">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-4 max-w-120 text-balance text-[17px] text-muted-foreground">The link may be old or mistyped. Search for what you were after, or head into the shop.</p>

        <form action="/products" method="get" role="search" aria-label="Search the store" className="mt-7 flex w-full max-w-120 gap-2">
          <label htmlFor="not-found-search" className="sr-only">
            Search {many}
          </label>
          <input
            id="not-found-search"
            type="search"
            name="q"
            placeholder={`Search ${many}`}
            className="h-13 min-w-0 flex-1 rounded-full border border-input bg-card px-5 text-base placeholder:text-muted-foreground"
          />
          <Button type="submit" size="pill">
            Search
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-1 text-[15px] font-medium">
          <Link href="/products" className={link}>
            Shop all {many}
          </Link>
          <Link href="/" className={link}>
            Back to home
          </Link>
        </div>
      </section>

      <ProductRow id="new-in" title="Just in" href="/products" products={newest?.items ?? []} lowStockThreshold={settings.lowStockThreshold} />
    </>
  );
}
