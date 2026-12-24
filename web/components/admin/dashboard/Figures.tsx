import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Comparison, Dashboard } from "@/lib/api/types";
import { change } from "@/lib/dashboard";
import { formatMoney, formatMoneyBrief } from "@/lib/money";
import { cn } from "@/lib/utils";

const count = (n: number) => n.toLocaleString("en-US");

// How the period went, each figure with its change from the days before
export function Figures({ kpis, days }: { kpis: Dashboard["kpis"]; days: number }) {
  const figures: { label: string; comparison: Comparison; format: (value: number) => string }[] = [
    { label: "Sales", comparison: kpis.revenueCents, format: formatMoneyBrief },
    { label: "Orders", comparison: kpis.orders, format: count },
    { label: "Average order", comparison: kpis.averageOrderCents, format: formatMoney },
    { label: "New customers", comparison: kpis.newCustomers, format: count },
  ];

  return (
    <div className="@container border-b">
      <dl className="grid grid-cols-2 gap-px bg-border @xl:grid-cols-4">
        {figures.map(({ label, comparison, format }) => (
          <div key={label} className="min-w-0 bg-card px-5 pb-3.75 pt-4 phone:px-4 phone:py-3.25">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>
              <span className="block text-[25px]/tight font-semibold tracking-[-0.03em] tabular-nums phone:text-[22px]/tight">{format(comparison.value)}</span>
              <Change comparison={comparison} before={`the ${days} days before, ${format(comparison.previous)}`} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// More is better for every figure here
function Change({ comparison, before }: { comparison: Comparison; before: string }) {
  const delta = change(comparison);
  if (!delta) return <span className="text-sm text-muted-foreground">None before</span>;
  if (delta.direction === "same") return <span className="text-sm text-muted-foreground">As before</span>;

  const up = delta.direction === "up";
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.75 text-sm font-medium", up ? "text-success" : "text-destructive")}>
      <Icon className="size-3.75" strokeWidth={2.4} aria-hidden />
      <span className="sr-only">{up ? "Up" : "Down"} </span>
      {count(delta.percent)}%<span className="sr-only"> on {before}</span>
    </span>
  );
}
