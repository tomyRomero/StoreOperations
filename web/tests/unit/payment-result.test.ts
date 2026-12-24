import { describe, expect, it } from "vitest";
import { outcomeOf } from "@/lib/payment-result";

describe("what the customer is told after paying", () => {
  it("shows a result as soon as there is one", () => {
    expect(outcomeOf(200, "paid", true)).toBe("paid");
    expect(outcomeOf(404, undefined, true)).toBe("not_found");
  });

  // A dropped connection says nothing about the payment, which may well have gone through
  it("asks again while the payment is processing or the store can't be reached", () => {
    expect(outcomeOf(200, "processing", true)).toBeNull();
    expect(outcomeOf(503, undefined, true)).toBeNull();
  });

  it("never calls it failed when the tries run out", () => {
    expect(outcomeOf(200, "processing", false)).toBe("processing");
    expect(outcomeOf(503, undefined, false)).toBe("unknown");
  });
});
