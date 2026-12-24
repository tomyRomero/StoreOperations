"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Folder, House, Mail, Package, Palette, SlidersHorizontal, Tag, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; shortLabel?: string };

const home: Item = { href: "/admin", label: "Home", icon: House };
const orders: Item = { href: "/admin/orders", label: "Orders", icon: Package };
const products: Item = { href: "/admin/products", label: "Products", icon: Tag };
const theme: Item = { href: "/admin/storefront", label: "Theme and brand", shortLabel: "Theme", icon: Palette };

const groups: { label: string | null; items: Item[] }[] = [
  {
    label: null,
    items: [
      home,
      orders,
      products,
      { href: "/admin/categories", label: "Departments", icon: Folder },
      { href: "/admin/customers", label: "Customers", icon: Users },
    ],
  },
  { label: "Marketing", items: [{ href: "/admin/newsletter", label: "Newsletter", icon: Mail }] },
  {
    label: "Store",
    items: [theme, { href: "/admin/activity", label: "Activity", icon: Activity }, { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal }],
  },
];

// What the phone's bar has room for. The rest is under its More button.
const barItems = [home, orders, products, theme];
const moreItems = groups.flatMap((group) => group.items).filter((item) => !barItems.includes(item));

// Home is current only on /admin itself; every other section also covers its sub-pages
function isCurrent(pathname: string, href: string) {
  return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

// Whether the page on screen is one of those under More
export function useMoreIsCurrent(): boolean {
  const pathname = usePathname();
  return moreItems.some((item) => isCurrent(pathname, item.href));
}

// The name of the section a console page belongs to, for the top bar
export function sectionLabel(pathname: string): string {
  return groups.flatMap((group) => group.items).find((item) => isCurrent(pathname, item.href))?.label ?? "Console";
}

// Paid orders not shipped yet, beside Orders
function ToShip({ count, className }: { count: number; className: string }) {
  if (count === 0) return null;
  return (
    <span className={cn("rounded-full tabular-nums", className)}>
      {count > 99 ? "99+" : count}
      <span className="sr-only"> to ship</span>
    </span>
  );
}

// The sidebar's sections, or their icons alone in the rail
export function AdminNav({ toShip }: { toShip: number }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Console" className="grid">
      {groups.map(({ label: group, items }) => (
        <div key={group ?? "main"} className="rail:not-first:mt-2 rail:not-first:border-t rail:not-first:pt-2">
          {group && (
            <p id={`console-${group.toLowerCase()}`} className="px-2.5 pb-1.5 pt-4.5 text-sm font-medium text-muted-foreground rail:sr-only">
              {group}
            </p>
          )}
          <ul className="grid gap-px" aria-labelledby={group ? `console-${group.toLowerCase()}` : undefined}>
            {items.map(({ href, label, icon: Icon }) => {
              const current = isCurrent(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    title={label}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative flex h-9.5 items-center gap-2.75 rounded-lg px-2.5 font-medium transition-colors rail:h-10.5 rail:justify-center rail:px-0",
                      current ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("size-4.75 shrink-0", current && "text-accent")} strokeWidth={1.7} aria-hidden />
                    <span className="whitespace-nowrap rail:sr-only">{label}</span>
                    {href === orders.href && <ToShip count={toShip} className="ml-auto bg-accent-subtle px-2 text-sm text-accent rail:absolute rail:left-[calc(50%+1px)] rail:top-0.5 rail:min-w-4.5 rail:bg-action rail:px-1.25 rail:text-center rail:text-[12.5px]/4.5 rail:font-semibold rail:text-white" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// The sections in the phone's bar, as items of its list
export function BarItems({ toShip }: { toShip: number }) {
  const pathname = usePathname();

  return barItems.map(({ href, label, shortLabel, icon: Icon }) => {
    const current = isCurrent(pathname, href);
    return (
      <li key={href}>
        <Link href={href} aria-current={current ? "page" : undefined} className={cn(barItem, current && "text-accent")}>
          <Icon className="size-5.5" strokeWidth={1.7} aria-hidden />
          {shortLabel ?? label}
          {href === orders.href && <ToShip count={toShip} className="absolute left-[calc(50%+5px)] top-0.5 min-w-4.5 bg-action px-1.25 text-center text-[12.5px]/4.5 font-semibold text-white" />}
        </Link>
      </li>
    );
  });
}

export const barItem = "relative grid w-full justify-items-center gap-1 rounded-lg py-1.5 text-[12.8px]/tight font-medium text-muted-foreground";

// The sections the phone's bar has no room for. A tap on one also closes the sheet they're in.
export function MoreItems({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  return moreItems.map(({ href, label, icon: Icon }) => {
    const current = isCurrent(pathname, href);
    return (
      <li key={href}>
        <Link href={href} onClick={onNavigate} aria-current={current ? "page" : undefined} className={moreItem}>
          <Icon className={cn("size-5 text-muted-foreground", current && "text-accent")} strokeWidth={1.7} aria-hidden />
          {label}
        </Link>
      </li>
    );
  });
}

export const moreItem = "flex h-12 w-full items-center gap-3.5 rounded-lg px-3 text-base font-medium hover:bg-muted";
