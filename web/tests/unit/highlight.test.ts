import { describe, expect, it } from "vitest";
import { matchParts } from "@/lib/highlight";

describe("matchParts", () => {
  it("splits around the match, keeping the text's own capitals", () => {
    expect(matchParts("Dipped mug", "mug")).toEqual(["Dipped ", "mug", ""]);
    expect(matchParts("Lamp shade", " LAM ")).toEqual(["", "Lam", "p shade"]);
  });

  it("marks only the first place it appears", () => {
    expect(matchParts("Mug and mug rack", "mug")).toEqual(["", "Mug", " and mug rack"]);
  });

  it("is null when there's nothing to mark", () => {
    expect(matchParts("Table lamp", "oak")).toBeNull();
    expect(matchParts("Table lamp", "  ")).toBeNull();
  });
});
