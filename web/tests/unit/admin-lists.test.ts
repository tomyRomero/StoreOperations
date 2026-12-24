import { describe, expect, it } from "vitest";
import { listHref, nextSort, oneOf, sortDirection, withParams } from "@/lib/admin-lists";
import type { AdminProductSummary } from "@/lib/api/types";
import { stockOf } from "@/lib/stock";

describe("admin list addresses", () => {
  it("leave out empty parameters and page 1", () => {
    expect(listHref("/admin/orders", { q: "", status: "pending", page: 1 })).toBe("/admin/orders?status=pending");
    expect(listHref("/admin/orders", { q: undefined, page: 3 })).toBe("/admin/orders?page=3");
    expect(listHref("/admin/orders", {})).toBe("/admin/orders");
  });

  it("go back to page 1 when anything but the page changes", () => {
    expect(withParams({ q: "ada", page: "3" }, { status: "shipped" })).toEqual({ q: "ada", status: "shipped" });
    expect(withParams({ q: "ada", page: "3" }, { page: 4 })).toEqual({ q: "ada", page: "4" });
    expect(withParams({ status: "shipped" }, { status: undefined })).toEqual({ status: undefined });
  });

  it("accept only known values", () => {
    expect(oneOf("shipped", ["pending", "shipped"] as const)).toBe("shipped");
    expect(oneOf("lost", ["pending", "shipped"] as const)).toBeUndefined();
    expect(oneOf(["pending", "shipped"], ["pending", "shipped"] as const)).toBe("pending");
  });
});

describe("sortable columns", () => {
  it("know which way they are sorted", () => {
    expect(sortDirection("total", "total")).toBe("ascending");
    expect(sortDirection("total_desc", "total")).toBe("descending");
    expect(sortDirection("placed_desc", "total")).toBe("none");
    expect(sortDirection(undefined, "total")).toBe("none");
  });

  it("start in their natural direction, then turn around", () => {
    expect(nextSort("placed_desc", "total", true)).toBe("total_desc");
    expect(nextSort("placed_desc", "name", false)).toBe("name");
    expect(nextSort("total_desc", "total", true)).toBe("total");
    expect(nextSort("total", "total", true)).toBe("total_desc");
  });
});

const product = (stock: number, variantCount: number, lowVariantCount: number, soldOutVariantCount: number) =>
  stockOf({ stock, variantCount, lowVariantCount, soldOutVariantCount } as AdminProductSummary);

describe("stockOf", () => {
  it("is judged by the variants, not by their sum", () => {
    expect(product(120, 3, 0, 0)).toEqual({ level: "in_stock", text: "120" });
    expect(product(3, 1, 1, 0)).toEqual({ level: "low", text: "3 left" });
    expect(product(120, 3, 1, 0)).toEqual({ level: "low", text: "120 left", detail: "1 of 3 variants low" });
    expect(product(120, 3, 2, 1)).toEqual({ level: "low", text: "120 left", detail: "1 of 3 variants sold out" });
    expect(product(30, 3, 3, 0)).toEqual({ level: "low", text: "30 left", detail: "Every variant low" });
    expect(product(0, 3, 3, 3)).toEqual({ level: "sold_out", text: "Sold out" });
  });
});
