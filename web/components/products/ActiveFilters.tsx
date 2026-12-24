"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { Category, FilterChoices } from "@/lib/api/types";
import { hueGroups } from "@/lib/hues";
import { priceRange, productFiltersHref, type ProductFilters } from "@/lib/product-filters";

type Props = { filters: ProductFilters; categories: Category[]; choices: FilterChoices };

// "Living ×" "Blue ×" "On sale ×" "Up to $50 ×": each is a link to the same list without that filter. It goes
// away once followed, so the focus moves on to the number of products.
export function ActiveFilters({ filters, categories, choices }: Props) {
  const without = (part: Partial<ProductFilters>) => productFiltersHref({ ...filters, page: 1, ...part });
  const value = (pair: string) => pair.slice(pair.indexOf(":") + 1);
  const range = priceRange(filters);

  // One for a whole circle of colors, one each for the rest
  const hues = choices.options.flatMap(({ name, values }) =>
    hueGroups(values)
      .map((hue) => ({ name: hue.name, options: hue.values.map((v) => `${name}:${v}`) }))
      .filter((hue) => hue.options.every((option) => filters.options.includes(option))),
  );
  const single = filters.options.filter((option) => !hues.some((hue) => hue.options.includes(option)));

  const chips = [
    ...filters.categoryIds.map((id) => ({
      label: categories.find((c) => c.id === id)?.name ?? "Department",
      href: without({ categoryIds: filters.categoryIds.filter((other) => other !== id) }),
    })),
    ...hues.map((hue) => ({ label: hue.name, href: without({ options: filters.options.filter((option) => !hue.options.includes(option)) }) })),
    ...single.map((option) => ({ label: value(option), href: without({ options: filters.options.filter((other) => other !== option) }) })),
    ...filters.facts.map((fact) => ({ label: value(fact), href: without({ facts: filters.facts.filter((other) => other !== fact) }) })),
    ...(range ? [{ label: range, href: without({ minCents: null, maxCents: null }) }] : []),
    ...(filters.inStock ? [{ label: "In stock", href: without({ inStock: false }) }] : []),
    ...(filters.onSale ? [{ label: "On sale", href: without({ onSale: false }) }] : []),
  ];

  if (chips.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-2 max-lg:hidden" aria-label="Filters in use">
      {chips.map((chip) => (
        <li key={chip.href}>
          <Link
            href={chip.href}
            scroll={false}
            onClick={() => document.getElementById("product-count")?.focus()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-3 pl-3.5 pr-2.5 text-[14.5px] font-medium transition-colors hover:bg-chip"
          >
            {chip.label}
            <X className="size-[15px]" aria-hidden />
            <span className="sr-only">, remove</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
