import { describe, expect, it } from "vitest";
import { failedChange, fieldErrors, problemMessage } from "@/lib/api/problems";

describe("problemMessage", () => {
  it("says the store couldn't be reached when there's no answer", () => {
    expect(problemMessage(undefined)).toMatch(/couldn't reach the store/);
  });

  it("rewords the few codes the site words differently", () => {
    expect(problemMessage({ status: 429, code: "RATE_LIMITED", detail: "Too many requests." })).toMatch(/wait a moment/);
  });

  it("points at the form when fields are wrong", () => {
    expect(problemMessage({ status: 400, errors: { email: ["Enter an email."] } })).toBe("Please check the highlighted fields.");
  });

  it("otherwise uses the API's own sentence", () => {
    expect(problemMessage({ status: 503, code: "PAYMENTS_NOT_CONFIGURED", detail: "Payments aren't set up on this store yet." }))
      .toBe("Payments aren't set up on this store yet.");
  });
});

describe("failedChange", () => {
  it("says a change may have been made when its answer got lost", () => {
    // What the client answers for a lost connection, and Next's own page for an API that didn't answer in time
    for (const lost of [undefined, "", "Internal Server Error"]) {
      expect(failedChange("Couldn't change the orders", lost)).toMatchObject({ title: "We can't tell if it went through" });
    }
  });

  it("says why when the API refused it", () => {
    expect(failedChange("Couldn't change the orders", { status: 409, detail: "The order was already shipped." }))
      .toMatchObject({ title: "Couldn't change the orders", description: "The order was already shipped." });
  });
});

describe("fieldErrors", () => {
  it("keeps the first message for each field, by its JSON name", () => {
    expect(fieldErrors({ errors: { email: ["Enter an email.", "Too long."], password: [] } })).toEqual({ email: "Enter an email." });
  });

  it("is empty for anything that isn't a problem", () => {
    expect(fieldErrors(undefined)).toEqual({});
    expect(fieldErrors("oops")).toEqual({});
  });
});
