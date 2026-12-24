"use client";

import { ChevronDown } from "lucide-react";
import { sortOptions, type ProductFilters, type SortOption } from "@/lib/product-filters";
import { useShowFilters } from "./use-show-filters";

// A native select: keyboard and screen readers handle it the way people expect. Changing it keeps
// the filters and goes back to page 1.
export function SortSelect({ filters }: { filters: ProductFilters }) {
  const goTo = useShowFilters();

  return (
    <label className="relative inline-flex items-center gap-2 text-[15px] text-muted-foreground">
      Sort
      <select
        value={filters.sort}
        onChange={(event) => goTo({ ...filters, sort: event.target.value as SortOption, page: 1 })}
        className="h-11 cursor-pointer appearance-none rounded-full border bg-card pl-4 pr-9.5 font-medium text-foreground"
      >
        {Object.entries(sortOptions).map(([value, option]) => (
          <option key={value} value={value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 size-4" aria-hidden />
    </label>
  );
}
