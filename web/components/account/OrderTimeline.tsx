import type { Order } from "@/lib/api/types";
import { formatWeekday, storeDay } from "@/lib/format";
import { orderProgress, type ProgressStep } from "@/lib/order-progress";
import { cn } from "@/lib/utils";

type Props = { order: Pick<Order, "status" | "timeline" | "estimatedDeliveryDate">; timeZone: string; today: string };

const dots: Record<ProgressStep["state"], string> = {
  done: "bg-foreground",
  current: "bg-foreground shadow-[0_0_0_5px_color-mix(in_oklab,var(--foreground)_22%,transparent)]",
  upcoming: "border-3 border-[color-mix(in_oklab,var(--foreground)_30%,var(--card))] bg-card",
  ended: "bg-foreground",
};

const spoken: Record<ProgressStep["state"], string> = { done: " (done)", current: " (current step)", upcoming: " (not yet)", ended: "" };

// The way the order takes: down on phones, across where there's room. Each step also says in words where the
// order is.
export function OrderTimeline({ order, timeZone, today }: Props) {
  const steps = orderProgress(order);

  return (
    <ol
      aria-label="Order progress"
      className="mt-8 grid @2xl:mt-10 @2xl:grid-cols-[repeat(var(--stretches),minmax(0,1fr))_auto]"
      style={{ "--stretches": steps.length - 1 } as React.CSSProperties}
    >
      {steps.map((step, index) => {
        const when = step.at
          ? formatWeekday(storeDay(step.at, timeZone), today)
          : step.label === "Delivered" && order.estimatedDeliveryDate
            ? `Expected ${formatWeekday(order.estimatedDeliveryDate, today)}`
            : null;

        return (
          <li key={step.label} aria-current={step.state === "current" ? "step" : undefined} className="relative pb-6 pl-8 text-[15px] last:pb-0 @2xl:pb-0 @2xl:pl-0 @2xl:pt-6.5">
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute bottom-[-4px] left-1.5 top-1 w-[3px] @2xl:inset-x-0 @2xl:bottom-auto @2xl:top-1.5 @2xl:h-[3px] @2xl:w-auto",
                  step.state === "done" ? "bg-foreground" : "bg-foreground/18",
                )}
              />
            )}
            <span aria-hidden className={cn("absolute left-0 top-1 size-[15px] rounded-full @2xl:top-0", dots[step.state])} />
            <span className="block font-medium">
              {step.label}
              <span className="sr-only">{spoken[step.state]}</span>
            </span>
            {when && <span className="block text-ink-2">{when}</span>}
          </li>
        );
      })}
    </ol>
  );
}
