import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/lib/api/types";
import { productFiltersHref, type ProductFilters } from "@/lib/product-filters";

const pill =
  "flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-card pr-4.5 text-[15px] font-medium transition-colors hover:border-foreground/30 aria-[current]:border-primary aria-[current]:bg-primary aria-[current]:text-primary-foreground";

// One tap to a single category (or all of them), keeping the search, sort and price. Options and facts are left
// behind: another category has its own.
export function CategoryChips({ categories, filters }: { categories: Category[]; filters: ProductFilters }) {
  // With one there's nothing to choose between
  if (categories.length < 2) return null;

  const to = (categoryIds: number[]) => productFiltersHref({ ...filters, options: [], facts: [], page: 1, categoryIds });
  const only = filters.categoryIds.length === 1 ? filters.categoryIds[0] : null;

  return (
    <nav aria-label="Departments" className="min-w-0">
      <ul className="edge-scroll gap-2 lg:flex-wrap lg:justify-end lg:overflow-visible">
        {/* On a phone the chosen one comes right after All, where it's seen without scrolling the row */}
        <li className="max-lg:-order-2">
          <Link href={to([])} aria-current={filters.categoryIds.length === 0 ? "page" : undefined} className={`${pill} pl-4.5`}>
            All
          </Link>
        </li>
        {categories.map((category) => (
          <li key={category.id} className={only === category.id ? "max-lg:-order-1" : undefined}>
            <Link href={to([category.id])} aria-current={only === category.id ? "page" : undefined} className={`${pill} pl-2`}>
              <span className="relative size-[34px]">
                <Image src={category.imageUrl} alt="" fill sizes="34px" className="rounded-[10px] object-contain" />
              </span>
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
