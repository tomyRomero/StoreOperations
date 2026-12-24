"use client";

import { useRef, useState } from "react";
import type { DailyRevenue } from "@/lib/api/types";
import { labelIndexes, niceTicks } from "@/lib/dashboard";
import { plural } from "@/lib/format";
import { formatMoney, formatMoneyBrief } from "@/lib/money";
import { cn } from "@/lib/utils";

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const day = (date: string) => new Date(`${date}T00:00:00Z`);

// Sales per day as a line with a soft fill, over a dashed one for the same days of the period before. The crosshair snaps
// to the nearest day under the pointer, and the arrow keys step through the days for keyboard and screen reader users.
// The last day is still running, so it's a dot of its own: joined to the line it would read as a fall.
// Places are shares of the plot, so it's as wide as its card without being measured.
export function SalesChart({ days }: { days: DailyRevenue[] }) {
  const plot = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  const n = days.length;
  const ticks = niceTicks(Math.max(...days.flatMap((d) => [d.revenueCents, d.previousRevenueCents]), 0));
  const top = ticks.length > 1 ? ticks[ticks.length - 1] : 1;
  const x = (i: number) => (n > 1 ? (i * 100) / (n - 1) : 50);
  const y = (cents: number) => 100 - (cents / top) * 100;

  const pathOf = (drawn: DailyRevenue[], cents: (d: DailyRevenue) => number) => drawn.map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(cents(d))}`).join("");
  const line = pathOf(days.slice(0, -1), (d) => d.revenueCents);
  const area = n > 1 ? `${line}L${x(n - 2)},100L0,100Z` : "";

  const nearest = (clientX: number) => {
    const { left, width } = plot.current!.getBoundingClientRect();
    return Math.min(Math.max(Math.round(((clientX - left) / width) * (n - 1)), 0), n - 1);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const current = active ?? n - 1;
    const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: n - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(Math.max(next, 0), n - 1));
  };

  const point = active === null ? null : days[active];

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label="Sales per day. Use the left and right arrow keys to read each day."
      onKeyDown={onKeyDown}
      onFocus={() => setActive((current) => current ?? n - 1)}
      onBlur={() => setActive(null)}
      onPointerMove={(event) => setActive(nearest(event.clientX))}
      onPointerLeave={() => setActive(null)}
      className="@container touch-pan-y rounded-sm pb-7.5 pr-1 pt-2.5"
      // Room for the widest amount beside the plot
      style={{ paddingLeft: 14 + 8 * Math.max(...ticks.map((tick) => formatMoneyBrief(tick).length)) }}
    >
      <div ref={plot} className="relative h-51.5 @max-sm:h-42">
        <svg aria-hidden className="block size-full overflow-visible">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x2="100%" y1={`${y(tick)}%`} y2={`${y(tick)}%`} className="stroke-border" strokeWidth={1} />
              <text x={-10} y={`${y(tick)}%`} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-sm tabular-nums">
                {formatMoneyBrief(tick)}
              </text>
            </g>
          ))}
          {/* Every second one where there's little room; the first and the last always show */}
          {labelIndexes(n, 7).map((i, place) => (
            <text
              key={i}
              x={`${x(i)}%`}
              y="100%"
              dy={24}
              textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              className={cn("fill-muted-foreground text-sm", place % 2 === 1 && "@max-sm:hidden")}
            >
              {shortDay.format(day(days[i].date))}
            </text>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="overflow-visible *:[vector-effect:non-scaling-stroke]">
            <path d={area} className="fill-accent" fillOpacity={0.1} />
            <path d={pathOf(days, (d) => d.previousRevenueCents)} className="stroke-muted-foreground" strokeWidth={1.5} strokeDasharray="3 4" opacity={0.75} />
            <path d={line} className="stroke-accent" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          {n > 0 && <circle cx={`${x(n - 1)}%`} cy={`${y(days[n - 1].revenueCents)}%`} r={3.5} className="fill-card stroke-accent" strokeWidth={2} />}
          {active !== null && (
            <g>
              <line x1={`${x(active)}%`} x2={`${x(active)}%`} y2="100%" className="stroke-foreground/40" strokeWidth={1} />
              <circle cx={`${x(active)}%`} cy={`${y(days[active].revenueCents)}%`} r={5} className="fill-accent stroke-card" strokeWidth={2} />
            </g>
          )}
        </svg>

        {point && active !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute -top-2.5 z-10 whitespace-nowrap rounded-[9px] bg-primary px-3 py-2 text-sm leading-snug text-primary-foreground tabular-nums"
            style={{ left: `${x(active)}%`, transform: x(active) > 60 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
          >
            <span className="block font-semibold">{formatMoney(point.revenueCents)}</span>
            <span className="block">
              {longDay.format(day(point.date))}, {plural(point.orders, "order")}
            </span>
            <span className="block opacity-75">
              {formatMoney(point.previousRevenueCents)} {n} days earlier
            </span>
          </div>
        )}
      </div>

      {/* What the crosshair shows, read out as the arrow keys move it */}
      <p className="sr-only" aria-live="polite">
        {point &&
          `${longDay.format(day(point.date))}: ${formatMoney(point.revenueCents)} from ${plural(point.orders, "order")}, ${formatMoney(point.previousRevenueCents)} ${n} days earlier`}
      </p>
    </div>
  );
}
