import { describe, expect, it } from "vitest";
import { idIn, pageHref, pageNumber, pageNumbers, searchText, showingRange } from "@/lib/paging";

describe("pageHref", () => {
  it("keeps every other filter and sets the page", () => {
    expect(pageHref("/products", { q: "lamp", category: ["1", "2"], page: "3" }, 2)).toBe(
      "/products?q=lamp&category=1&category=2&page=2",
    );
  });

  it("leaves the page out for page 1, so the first page has one address", () => {
    expect(pageHref("/products", { q: "lamp", page: "4" }, 1)).toBe("/products?q=lamp");
    expect(pageHref("/products", { page: "4" }, 1)).toBe("/products");
  });

  it("skips parameters that aren't set", () => {
    expect(pageHref("/admin/orders", { status: undefined, q: "A1" }, 2)).toBe("/admin/orders?q=A1&page=2");
  });
});

describe("what an address asks for", () => {
  it("falls back to the first page when the API would refuse the number", () => {
    expect([undefined, "4", "0", "x", "10001"].map(pageNumber)).toEqual([1, 4, 1, 1, 1]);
  });

  it("has no id when it can't be one", () => {
    expect(["7", "0", "1.5", "chair", "99999999999"].map(idIn)).toEqual([7, null, null, null, null]);
  });

  it("cuts a search at the longest one the API takes", () => {
    expect(searchText(` ${"a".repeat(300)}`)).toBe("a".repeat(100));
  });
});

describe("pageNumbers", () => {
  it("shows every page when there are only a few", () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("shows the ends and the current page's neighbors, with gaps between", () => {
    expect(pageNumbers(6, 12)).toEqual([1, "gap", 5, 6, 7, "gap", 12]);
    expect(pageNumbers(1, 12)).toEqual([1, 2, "gap", 12]);
    expect(pageNumbers(12, 12)).toEqual([1, "gap", 11, 12]);
  });

  it("fills a gap of one page with that page instead of an ellipsis", () => {
    expect(pageNumbers(4, 12)).toEqual([1, 2, 3, 4, 5, "gap", 12]);
  });
});

describe("showingRange", () => {
  it("counts the items on this page", () => {
    expect(showingRange(1, 8, 12)).toBe("Showing 1 to 8 of 12");
    expect(showingRange(2, 8, 12)).toBe("Showing 9 to 12 of 12");
  });

  it("says when there's nothing", () => {
    expect(showingRange(1, 8, 0)).toBe("Nothing to show");
  });
});
