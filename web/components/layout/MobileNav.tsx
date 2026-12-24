"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { StoreLogo } from "@/components/brand/StoreLogo";
import { useCurrentUser } from "@/components/CurrentUserProvider";
import type { Category } from "@/lib/api/types";
import { currentPath, signInPath } from "@/lib/sign-in-path";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

const bigLink = "flex min-h-14 items-center border-b py-2.5 text-[22px] font-medium leading-tight tracking-[-0.025em]";
const smallLink = "flex min-h-11 w-full items-center text-base text-muted-foreground transition-colors hover:text-foreground";

// The phone menu. Following a link closes it.
export function MobileNav({ categories, hasDeals }: { categories: Category[]; hasDeals: boolean }) {
  const [open, setOpen] = useState(false);
  const user = useCurrentUser();
  const here = currentPath(usePathname(), useSearchParams());
  const signOut = useSignOut();
  const close = () => setOpen(false);

  const shop = [
    { href: "/products", label: "Shop" },
    ...categories.map((category) => ({ href: `/products?category=${category.id}`, label: category.name })),
    ...(hasDeals ? [{ href: "/products?sale=1", label: "Sale", className: "text-sale" }] : []),
  ];
  const more = [
    ...(user?.isAdmin ? [{ href: "/admin", label: "Staff" }] : []),
    ...(user
      ? [
          { href: "/account", label: "Account" },
          { href: "/account/orders", label: "Orders" },
          { href: "/account/addresses", label: "Addresses" },
        ]
      : [
          { href: signInPath(here), label: "Sign in" },
          { href: "/orders/find", label: "Find your order" },
        ]),
    { href: "/shipping-returns", label: "Shipping and returns" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" aria-label="Menu" className="-ml-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-foreground/9 lg:hidden">
          <svg aria-hidden viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 8h16M4 16h16" />
          </svg>
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="overflow-y-auto">
        <SheetHeader className="border-0">
          <SheetTitle asChild>
            <div className="flex">
              <StoreLogo />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">Departments, your account and help</SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-5 pb-8">
          <nav aria-label="Shop">
            <ul>
              {shop.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={close} className={cn(bigLink, "className" in link && link.className)}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Account and help">
            <ul>
              {more.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={close} className={smallLink}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {user && (
                <li>
                  <button
                    type="button"
                    className={smallLink}
                    onClick={() => {
                      close();
                      void signOut(here);
                    }}
                  >
                    Sign out
                  </button>
                </li>
              )}
            </ul>
          </nav>

          <ThemeToggle withLabel className={cn(smallLink, "gap-3 border-t pt-3")} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
