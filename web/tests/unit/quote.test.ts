import { describe, expect, it } from "vitest";
import type { Checkout } from "@/lib/api/types";
import { quoteChange } from "@/lib/quote";

const shown = { clientSecret: "pi_1_secret", lines: [{ name: "Night serum", quantity: 1 }], totalCents: 4000 } as Checkout;

describe("the quote, asked again right before paying", () => {
  it("lets the shopper pay the total they're looking at", () => {
    expect(quoteChange(shown, { ...shown })).toBeNull();
  });

  it("shows a new total before anyone pays it", () => {
    expect(quoteChange(shown, { ...shown, totalCents: 5000 })).toBe("Your total is now $50.00. Check your order, then pay.");
  });

  it("stops for anything else that changed, such as a payment that was replaced", () => {
    expect(quoteChange(shown, { ...shown, clientSecret: "pi_2_secret" })).toBe("Your order changed. Check it, then pay.");
  });
});
