import { Suspense } from "react";
import Link from "next/link";
import { StoreLogo } from "@/components/brand/StoreLogo";
import { SearchPalette } from "@/components/search/SearchPalette";
import type { Category } from "@/lib/api/types";
import { AccountMenu } from "./AccountMenu";
import { CartButton } from "./CartButton";
import { HeaderNav } from "./HeaderNav";
import { MobileNav } from "./MobileNav";
import { ThemeToggle } from "./ThemeToggle";

type Props = {
  categories: Category[];
  hasDeals: boolean;
  // From Store settings, for "only 3 left" in search results
  lowStockThreshold: number;
};

// The parts in Suspense read the address: to come back after signing in, to mark the current list
export function SiteHeader({ categories, hasDeals, lowStockThreshold }: Props) {
  return (
    <header className="header-glass sticky top-0 z-40">
      <div className="container flex h-15 items-center gap-2 lg:h-18 lg:gap-9">
        <Suspense>
          <MobileNav categories={categories} hasDeals={hasDeals} />
        </Suspense>
        <Link href="/" className="flex min-h-11 min-w-0 items-center rounded-lg lg:max-w-64 lg:shrink-0">
          <StoreLogo />
          <span className="sr-only">, home</span>
        </Link>
        <Suspense>
          <HeaderNav categories={categories} hasDeals={hasDeals} />
        </Suspense>

        <div className="ml-auto flex shrink-0 items-center lg:gap-1.5">
          <Suspense>
            <SearchPalette categories={categories} lowStockThreshold={lowStockThreshold} />
          </Suspense>
          <ThemeToggle className="size-10.5 justify-center rounded-full hover:bg-foreground/9 max-lg:hidden" />
          <Suspense>
            <AccountMenu />
          </Suspense>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
