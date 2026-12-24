import type { AdminOrder, Order, OrderStatus } from "./api/types";
import { storeDay } from "./format";

// An order that was called off or came back: its money goes back
export type Ending = "cancelled" | "refunded";
export const hasEnded = (status: OrderStatus): status is Ending => status === "cancelled" || status === "refunded";

type Paid = Pick<AdminOrder, "status" | "totalCents" | "refundedCents" | "disputedCents">;

// Part of it, or all, can have gone back already from Stripe's dashboard
export const unrefunded = (order: Paid) => order.totalCents - order.refundedCents;

// How an order would end now: cancelled while it's still here, refunded once it has left. Null when it has already, or
// while the customer's bank is looking into the payment.
export function endingOf(order: Paid): Ending | null {
  if (hasEnded(order.status) || (order.disputedCents > 0 && unrefunded(order) > 0)) return null;
  return order.status === "pending" ? "cancelled" : "refunded";
}

// The steps an order goes through, for the tracking timeline: Placed, Shipped, Delivered. An order that
// was cancelled or refunded ends there instead, after the steps it did reach.
export type ProgressStep = {
  label: string;
  state: "done" | "current" | "upcoming" | "ended";
  // When the order reached this step (UTC), from its history
  at: string | null;
};

const flow = [
  { status: "pending", label: "Placed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
] as const;

export function orderProgress(order: Pick<Order, "status" | "timeline">): ProgressStep[] {
  // The latest time the order entered each status
  const reached = new Map<string, string>();
  for (const step of order.timeline) reached.set(step.status, step.changedAtUtc);

  if (hasEnded(order.status)) {
    const before = flow
      .filter((step) => reached.has(step.status))
      .map((step) => ({ label: step.label, state: "done" as const, at: reached.get(step.status) ?? null }));
    return [...before, { label: order.status === "cancelled" ? "Cancelled" : "Refunded", state: "ended", at: reached.get(order.status) ?? null }];
  }

  const current = flow.findIndex((step) => step.status === order.status);
  return flow.map((step, index) => ({
    label: step.label,
    state: index < current ? "done" : index === current ? (index === flow.length - 1 ? "done" : "current") : "upcoming",
    at: index <= current ? (reached.get(step.status) ?? null) : null,
  }));
}

// Where an order stands, as its page's title. The only day it names ahead is one the store entered, and not
// once that day is over: "On its way,\nhere by Thursday". Both days are the store's ("2026-12-21").
export function orderHeadline(order: Pick<Order, "status" | "timeline" | "estimatedDeliveryDate">, timeZone: string, today: string): string {
  const expected = order.estimatedDeliveryDate;
  const arrival = !expected || expected < today ? "" : expected === today ? ",\nhere today" : `,\nhere by ${dayName(expected, today)}`;

  switch (order.status) {
    case "pending":
      return `Getting it ready${arrival}`;
    case "shipped":
      return `On its way${arrival}`;
    case "delivered": {
      const step = order.timeline.findLast(({ status }) => status === "delivered");
      const day = step && storeDay(step.changedAtUtc, timeZone);
      return !day ? "Delivered" : day === today ? "Delivered today" : `Delivered on ${monthDay(day)}`;
    }
    case "cancelled":
      return "This order was cancelled";
    case "refunded":
      return "This order was refunded";
  }
}

const dayMs = 24 * 60 * 60 * 1000;

// "Thursday" within the coming week, "Jan 4" after that
function dayName(day: string, today: string): string {
  if (Date.parse(day) - Date.parse(today) >= 7 * dayMs) return monthDay(day);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(day));
}

function monthDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(day));
}
