import { describe, expect, it } from "vitest";
import { addressLines, addressOneLine, formatDate, formatDay, formatMoment, matches, returnsSummary, shippingOffer, shippingSummary } from "@/lib/format";
import type { PostalAddress } from "@/lib/api/types";

describe("formatDate", () => {
  // 11:30 pm in New York on Sep 30 is already Oct 1 in UTC
  const lateEvening = "2026-10-01T03:30:00Z";

  it("uses the store's calendar, not the server's", () => {
    expect(formatDate(lateEvening, "America/New_York")).toBe("Sep 30, 2026");
    expect(formatDate(lateEvening, "UTC")).toBe("Oct 1, 2026");
  });
});

describe("formatMoment", () => {
  // Thursday, 1 pm in New York
  const now = new Date("2026-10-01T17:00:00Z");

  it.each([
    ["2026-10-01T04:05:00Z", "Today, 12:05 am"],
    ["2026-10-01T03:30:00Z", "Yesterday, 11:30 pm"],
    ["2026-09-25T16:00:00Z", "Fri, 12:00 pm"],
    ["2026-09-24T16:00:00Z", "Sep 24"],
    ["2025-12-31T16:00:00Z", "Dec 31, 2025"],
  ])("%s reads %j", (utc, text) => {
    expect(formatMoment(utc, "America/New_York", now)).toBe(text);
  });
});

describe("matches", () => {
  it("agrees with how many there are", () => {
    expect(matches(1, "product")).toBe("1 product matches");
    expect(matches(0, "department")).toBe("0 departments match");
    expect(matches(1482, "order")).toBe("1,482 orders match");
  });
});

describe("formatDay", () => {
  it("shows a date without a time as written, whatever the time zone", () => {
    expect(formatDay("2026-10-06")).toBe("Oct 6, 2026");
    expect(formatDay("2026-01-01")).toBe("Jan 1, 2026");
  });
});

describe("addresses", () => {
  const full: PostalAddress = {
    recipientName: "Ada Lovelace",
    line1: "1 Main St",
    line2: "Apt 4",
    city: "Springfield",
    state: "IL",
    postalCode: "62701",
    countryCode: "US",
  };

  it("lists the lines a label needs, skipping empty ones", () => {
    expect(addressLines(full)).toEqual(["1 Main St", "Apt 4", "Springfield, IL 62701"]);
    expect(addressLines({ ...full, line2: null, state: null })).toEqual(["1 Main St", "Springfield, 62701"]);
  });

  it("fits on one line for a dropdown", () => {
    expect(addressOneLine(full)).toBe("Ada Lovelace, 1 Main St, Apt 4, Springfield, IL 62701");
  });
});

describe("shippingSummary", () => {
  it("promises free shipping only when the store has a threshold", () => {
    expect(shippingSummary({ shippingFlatRateCents: 1000, freeShippingThresholdCents: null })).toBe("$10 flat-rate shipping");
    expect(shippingSummary({ shippingFlatRateCents: 1000, freeShippingThresholdCents: 15000 })).toBe("Free shipping on orders from $150");
  });

  it("says free when the flat rate is zero", () => {
    expect(shippingSummary({ shippingFlatRateCents: 0, freeShippingThresholdCents: null })).toBe("Free shipping on every order");
  });
});

describe("shippingOffer", () => {
  it.each([
    [800, 7500, "Free shipping from $75", "$8 on anything smaller."],
    [750, null, "$7.50 shipping", "One price, however much you buy."],
    [0, 7500, "Free shipping", "On every order, whatever its size."],
    [800, 0, "Free shipping", "On every order, whatever its size."],
  ])("offers a %i flat rate and a %s threshold as what they come to", (flat, free, title, text) => {
    expect(shippingOffer({ shippingFlatRateCents: flat, freeShippingThresholdCents: free })).toEqual({ title, text });
  });
});

describe("returnsSummary", () => {
  it.each([
    ["no_returns", null, "All sales are final"],
    ["exchanges", 30, "Exchanges within 30 days"],
    ["refunds", 1, "Refunds within 1 day"],
  ] as const)("%s with %s days reads %j", (returnPolicy, returnWindowDays, text) => {
    expect(returnsSummary({ returnPolicy, returnWindowDays })).toBe(text);
  });
});
