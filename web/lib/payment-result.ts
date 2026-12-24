import type { PaymentResult } from "./api/types";

// "unknown" when the store couldn't be reached or answered with an error, which says nothing about the payment
export type Outcome = PaymentResult | "not_found" | "unknown";

// What to tell the customer after asking about a payment, or null to ask again
export function outcomeOf(status: number, result: PaymentResult | undefined, triesLeft: boolean): Outcome | null {
  if (status === 404 || status === 400) return "not_found";
  const outcome = result ?? "unknown";
  return triesLeft && (outcome === "processing" || outcome === "unknown") ? null : outcome;
}
