import Link from "next/link";
import { cn } from "@/lib/utils";

export type FilterTab = { label: string; href: string; current: boolean; count?: number };

// One way of narrowing a list (by status, by role), as links: each tab is its own address
export function FilterTabs({ label, tabs }: { label: string; tabs: FilterTab[] }) {
  return (
    <nav aria-label={label} className="min-w-0 phone:-mx-3.5 phone:w-[calc(100%+1.75rem)] phone:overflow-x-auto phone:px-3.5 phone:py-1.5 phone:[scrollbar-width:none]">
      <ul className="flex gap-0.5 phone:w-max max-[1180px]:flex-wrap phone:flex-nowrap">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.current ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 font-medium text-muted-foreground transition-colors hover:text-foreground phone:h-11",
                tab.current && "bg-muted text-foreground"
              )}
            >
              {tab.label}
              {tab.count !== undefined && <span className="text-sm font-normal text-muted-foreground tabular-nums">{tab.count.toLocaleString("en-US")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// The row over a list: its tabs, and what else narrows it
export function ListFilters({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2.5 border-b px-5 py-3.5 phone:px-3.5 phone:py-3">{children}</div>;
}
