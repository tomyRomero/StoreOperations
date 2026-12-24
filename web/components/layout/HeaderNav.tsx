"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Category } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type Props = {
  categories: Category[];
  // Offered only while something is on a deal
  hasDeals: boolean;
};

const linkClasses =
  "block whitespace-nowrap rounded-full px-2.5 py-2.5 text-[15px] leading-normal text-muted-foreground transition-colors duration-[120ms] hover:text-foreground focus-visible:-outline-offset-3 aria-[current]:font-medium aria-[current]:text-foreground xl:px-3";

// The link for the list being viewed is marked current, whatever its search, price or sort. The header shows as
// many categories as fit on its one line: the list wraps, and only its first line is tall enough to be seen.
export function HeaderNav({ categories, hasDeals }: Props) {
  const onList = usePathname() === "/products";
  const searchParams = useSearchParams();
  const chosen = onList ? searchParams.getAll("category") : [];
  const sale = onList && searchParams.get("sale") === "1";
  const list = useRef<HTMLUListElement>(null);

  // The ones on the lines nobody sees leave the tab order too, and Sale moves up to the last one that shows
  useEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const observer = new ResizeObserver(() => {
      const items = [...ul.children] as HTMLElement[];
      const last = items.findLast((item) => item.offsetTop === 0);
      for (const item of items) item.style.visibility = item.offsetTop > 0 ? "hidden" : "";
      const sale = ul.nextElementSibling as HTMLElement | null;
      if (sale && last) sale.style.translate = `${last.offsetLeft + last.offsetWidth - ul.clientWidth}px`;
    });
    observer.observe(ul);
    return () => observer.disconnect();
  }, [categories, hasDeals]);

  const current = (is: boolean) => (is ? ("page" as const) : undefined);

  return (
    <nav aria-label="Main" className="flex min-w-0 gap-0.5 max-lg:hidden">
      <Link href="/products" aria-current={current(onList && chosen.length === 0 && !sale)} className={linkClasses}>
        Shop
      </Link>
      <ul ref={list} className="relative flex h-[42.5px] min-w-0 flex-wrap gap-0.5 overflow-hidden">
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={`/products?category=${category.id}`}
              aria-current={current(!sale && chosen.length === 1 && chosen[0] === String(category.id))}
              className={linkClasses}
            >
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
      {hasDeals && (
        <Link href="/products?sale=1" aria-current={current(sale && chosen.length === 0)} className={cn(linkClasses, "text-sale hover:text-sale aria-[current]:text-sale")}>
          Sale
        </Link>
      )}
    </nav>
  );
}
