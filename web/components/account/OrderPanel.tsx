import type { ReactNode } from "react";
import { storeDay } from "@/lib/format";
import { hasEnded, orderHeadline } from "@/lib/order-progress";
import { cn } from "@/lib/utils";
import { OrderTimeline } from "./OrderTimeline";

type Props = {
  order: React.ComponentProps<typeof OrderTimeline>["order"];
  timeZone: string;
  // Instead of where the order stands, right after paying
  title?: string;
  // h2 on a page with a title of its own
  heading?: "h1" | "h2";
  // What there is to say and do about it, between the title and its way
  children?: ReactNode;
};

// The top of an order's page: where it stands in one sentence, and the way it takes
export function OrderPanel({ order, timeZone, title, heading: Heading = "h1", children }: Props) {
  const today = storeDay(new Date(), timeZone);
  const ended = hasEnded(order.status);

  return (
    <section aria-labelledby="order-panel" className="@container">
      <div className={cn("rounded-stage border bg-card px-5.5 py-7 @2xl:px-12 @2xl:pb-10.5 @2xl:pt-11", !ended && "panel-light")}>
        <Heading
          id="order-panel"
          className={cn("whitespace-pre-line font-semibold tracking-[-0.045em]", Heading === "h1" ? "text-[clamp(36px,4.6cqi,64px)]/[1.03]" : "text-[clamp(28px,4cqi,40px)]/[1.08]")}
        >
          {title ?? orderHeadline(order, timeZone, today)}
        </Heading>
        {children}
        <OrderTimeline order={order} timeZone={timeZone} today={today} />
      </div>
    </section>
  );
}
