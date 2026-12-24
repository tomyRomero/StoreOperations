"use client";

import Link, { useLinkStatus } from "next/link";
import { dashboardRanges, type DashboardRange } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

// The period the figures and the chart cover. Each is its own address; 30 days is the page itself.
export function RangePicker({ days, className }: { days: DashboardRange; className?: string }) {
  return (
    <nav aria-label="Period" className={cn("flex rounded-[9px] bg-muted p-0.75", className)}>
      {dashboardRanges.map((range) => (
        <Link
          key={range}
          href={range === 30 ? "/admin" : `/admin?days=${range}`}
          scroll={false}
          aria-current={range === days ? "page" : undefined}
          className={cn(
            "grid h-8 place-items-center rounded-[7px] px-3.25 text-[14.5px] font-medium transition-colors phone:h-10 phone:flex-1",
            range === days ? "bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.14)] dark:bg-chip" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Days range={range} />
        </Link>
      ))}
    </nav>
  );
}

// The figures on screen stay until the next ones are here; the period they come for pulses meanwhile
function Days({ range }: { range: DashboardRange }) {
  return <span className={cn(useLinkStatus().pending && "animate-pulse text-foreground")}>{range} days</span>;
}
