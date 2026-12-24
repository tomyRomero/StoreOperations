"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, LogOut, MapPin, Package, User } from "lucide-react";
import { personName } from "@/lib/format";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";

type Props = {
  username: string;
  email: string;
  // How many orders and saved addresses, or null when the API couldn't say
  orderCount: number | null;
  addressCount: number | null;
};

const row = "flex items-center gap-3 lg:h-11 lg:rounded-field lg:px-3.5";
const icon = "size-[18px] max-lg:hidden";

// Beside the page on a large screen, a row over it on a phone
export function AccountNav({ username, email, orderCount, addressCount }: Props) {
  const pathname = usePathname();
  const signOut = useSignOut();

  const items = [
    { label: "Overview", href: "/account", icon: User, count: null },
    { label: "Orders", href: "/account/orders", icon: Package, count: orderCount },
    { label: "Addresses", href: "/account/addresses", icon: MapPin, count: addressCount },
    { label: "Password", href: "/account/password", icon: KeyRound, count: null },
  ];
  const isActive = (href: string) => (href === "/account" ? pathname === href : pathname.startsWith(href));

  return (
    <nav aria-label="Your account" className="min-w-0 text-[15px]">
      <div className="mb-4 max-lg:hidden">
        <p className="truncate text-base font-medium">{personName(username)}</p>
        <p className="truncate text-muted-foreground">{email}</p>
      </div>

      <ul className="edge-scroll justify-between gap-5 sm:justify-start sm:gap-8 lg:-mx-3.5 lg:grid lg:justify-stretch lg:gap-1">
        {items.map(({ label, href, icon: Icon, count }) => (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                row,
                "border-b-2 border-transparent py-2.5 font-medium text-muted-foreground transition-colors hover:text-foreground lg:border-0 lg:py-0",
                "aria-[current]:border-foreground aria-[current]:text-foreground lg:aria-[current]:bg-surface-3",
              )}
            >
              <Icon className={icon} strokeWidth={1.8} aria-hidden />
              {label}
              {count !== null && count > 0 && (
                <span className="ml-auto font-normal tabular-nums text-muted-foreground max-lg:hidden">
                  <span className="sr-only">, </span>
                  {count}
                </span>
              )}
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <button type="button" onClick={() => void signOut()} className={cn(row, "w-full py-2.5 font-medium lg:py-0 lg:font-normal text-muted-foreground transition-colors hover:text-foreground")}>
            <LogOut className={icon} strokeWidth={1.8} aria-hidden />
            Sign out
          </button>
        </li>
      </ul>
    </nav>
  );
}
