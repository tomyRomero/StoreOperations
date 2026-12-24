"use client";

import { startTransition, useOptimistic } from "react";
import type { FilterChoices } from "@/lib/api/types";
import type { ProductFilters as Filters } from "@/lib/product-filters";
import { ProductFilters } from "./ProductFilters";
import { useShowFilters } from "./use-show-filters";

type Props = { choices: FilterChoices; hasDeals: boolean; filters: Filters };

// The filters beside the list. A tick shows at once and the list follows; the box keeps the focus. The boxes are
// a plain GET form to /products, with a button of its own for a browser without JavaScript.
export function FilterRail({ choices, hasDeals, filters }: Props) {
  const goTo = useShowFilters();
  const [shown, show] = useOptimistic(filters);

  const apply = (next: Filters) =>
    startTransition(() => {
      show(next);
      goTo(next);
    });

  // Filters the chosen categories have no box for keep narrowing the list until a chip takes them off
  const offered = (groups: { name: string; values: { name: string }[] }[]) => groups.flatMap((group) => group.values.map((value) => `${group.name}:${value.name}`));
  const kept = [
    ...(filters.q ? [["q", filters.q]] : []),
    ...(filters.sort !== "newest" ? [["sort", filters.sort]] : []),
    ...filters.categoryIds.map((id) => ["category", String(id)]),
    ...filters.options.filter((option) => !offered(choices.options).includes(option)).map((option) => ["option", option]),
    ...filters.facts.filter((fact) => !offered(choices.facts).includes(fact)).map((fact) => ["fact", fact]),
  ];

  return (
    <form action="/products" method="get" className="grid gap-6.5">
      {kept.map(([name, value]) => (
        <input key={`${name}=${value}`} type="hidden" name={name} value={value} />
      ))}
      <ProductFilters choices={choices} hasDeals={hasDeals} filters={shown} onChange={apply} />
      <noscript>
        <button type="submit" className="h-11 w-full rounded-button bg-primary font-medium text-primary-foreground">
          Show these
        </button>
      </noscript>
    </form>
  );
}
