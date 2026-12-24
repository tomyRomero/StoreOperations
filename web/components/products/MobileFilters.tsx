"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { useCountOf } from "@/components/StoreBrandProvider";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { api } from "@/lib/api/browser";
import type { FilterChoices } from "@/lib/api/types";
import { activeFilterCount, clearedFilters, priceRange, productFiltersHref, type ProductFilters as Filters } from "@/lib/product-filters";
import { cn } from "@/lib/utils";
import { ProductFilters } from "./ProductFilters";
import { useShowFilters } from "./use-show-filters";

type Props = { choices: FilterChoices; hasDeals: boolean; filters: Filters };

const pill =
  "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-card px-4 text-[15px] transition-colors aria-[current]:border-primary aria-[current]:bg-primary aria-[current]:text-primary-foreground";

// On phones: one row to swipe through, with all the filters behind the first button and the common ones a tap away
export function MobileFilters({ choices, hasDeals, filters }: Props) {
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(filters);
  const quick: { label: string | null; on: boolean; change: Partial<Filters> }[] = [
    ...choices.prices.map(({ maxCents }) => {
      const on = filters.minCents === null && filters.maxCents === maxCents;
      return { label: priceRange({ ...filters, minCents: null, maxCents }), on, change: { minCents: null, maxCents: on ? null : maxCents } };
    }),
    { label: "In stock", on: filters.inStock, change: { inStock: !filters.inStock } },
    ...(hasDeals || filters.onSale ? [{ label: "On sale", on: filters.onSale, change: { onSale: !filters.onSale } }] : []),
  ];

  return (
    <div className="edge-scroll gap-2 py-0.5 lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button type="button" className={cn(pill, "font-medium")}>
            <SlidersHorizontal className="size-4.5" aria-hidden />
            Filters
            {active > 0 && (
              <span className="text-muted-foreground tabular-nums">
                {active}
                <span className="sr-only"> on</span>
              </span>
            )}
          </button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[85dvh] max-h-none rounded-t-card bg-background">
          <FilterSheet choices={choices} hasDeals={hasDeals} filters={filters} close={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      {quick.map(({ label, on, change }) => (
        <Link key={label} href={productFiltersHref({ ...filters, page: 1, ...change })} scroll={false} aria-current={on ? "true" : undefined} className={pill}>
          {label}
        </Link>
      ))}
    </div>
  );
}

// Holds the ticks until Show is pressed, which says how many products they'd find
function FilterSheet({ choices, hasDeals, filters, close }: Props & { close: () => void }) {
  const goTo = useShowFilters();
  const countOf = useCountOf();
  const [draft, setDraft] = useState(filters);
  const [found, setFound] = useState<number | null>(null);

  // Asks for just the count, a moment after the last change
  useEffect(() => {
    if (draft === filters) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const { data } = await api.GET("/api/products", {
        params: {
          query: {
            categoryId: draft.categoryIds,
            option: draft.options,
            fact: draft.facts,
            search: draft.q || undefined,
            onDeal: draft.onSale || undefined,
            inStock: draft.inStock || undefined,
            minPriceCents: draft.minCents ?? undefined,
            maxPriceCents: draft.maxCents ?? undefined,
            pageSize: 1,
          },
        },
      });
      if (!stale) setFound(data?.totalCount ?? null);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [draft, filters]);

  return (
    <>
      <SheetHeader className="flex items-center justify-between border-0">
        <SheetTitle>Filters</SheetTitle>
        {activeFilterCount(draft) > 0 && (
          <button type="button" onClick={() => setDraft(clearedFilters(draft))} className="min-h-11 px-2 text-[15px] underline underline-offset-3">
            Clear all
          </button>
        )}
      </SheetHeader>
      <SheetDescription className="sr-only">Narrow the list by price, color, options, deals and availability.</SheetDescription>
      <div className="grid min-h-0 content-start gap-6 overflow-y-auto px-5 pb-6">
        <ProductFilters choices={choices} hasDeals={hasDeals} filters={draft} onChange={setDraft} roomy />
      </div>
      <SheetFooter>
        <Button
          size="pill"
          onClick={() => {
            close();
            goTo(draft);
          }}
        >
          <span aria-live="polite">{found === null ? "Show results" : found === 0 ? "Nothing matches yet" : `Show ${countOf(found)}`}</span>
        </Button>
      </SheetFooter>
    </>
  );
}
