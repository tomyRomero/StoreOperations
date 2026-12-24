import { describe, expect, it } from "vitest";
import { activeFilterCount, canonicalProductsHref, clearedFilters, offeredOptions, parseProductFilters, productFiltersHref } from "@/lib/product-filters";

describe("parseProductFilters", () => {
  it("reads every filter from the address", () => {
    expect(
      parseProductFilters({ q: " lamp ", category: ["2", "3"], option: ["Color:Oat", "Size:M"], fact: "Ratio:16:9", sale: "1", inStock: "1", min: "5", max: "30.5", sort: "price-asc", page: "2" }),
    ).toEqual({
      q: "lamp",
      categoryIds: [2, 3],
      options: ["Color:Oat", "Size:M"],
      facts: ["Ratio:16:9"],
      onSale: true,
      inStock: true,
      minCents: 500,
      maxCents: 3050,
      sort: "price-asc",
      page: 2,
    });
  });

  it("falls back to the defaults for anything it can't read", () => {
    expect(parseProductFilters({ category: ["two", "2", "2"], option: ["Oat", ":Oat", "Color:"], min: "cheap", sort: "random", page: "-1" })).toEqual({
      q: "",
      categoryIds: [2],
      options: [],
      facts: [],
      onSale: false,
      inStock: false,
      minCents: null,
      maxCents: null,
      sort: "newest",
      page: 1,
    });
  });
});

describe("a circle of several colors", () => {
  it("is all of its values, one to a line in a form sent without JavaScript", () => {
    expect(parseProductFilters({ option: ["Color:Navy\r\nColor:Ink", "Size:M"] }).options).toEqual(["Color:Navy", "Color:Ink", "Size:M"]);
  });
});

describe("productFiltersHref", () => {
  it("leaves the defaults out, so every view has one address", () => {
    expect(productFiltersHref(parseProductFilters({}))).toBe("/products");
    expect(productFiltersHref(parseProductFilters({ sort: "newest", page: "1" }))).toBe("/products");
  });

  it("round-trips the filters", () => {
    const href = productFiltersHref(parseProductFilters({ q: "table lamp", category: "1", option: "Color:Oat", fact: "Material:Wool", sale: "1", inStock: "1", min: "7.5", max: "40", sort: "price-desc" }));

    expect(href).toBe("/products?q=table+lamp&category=1&option=Color%3AOat&fact=Material%3AWool&sale=1&inStock=1&min=7.50&max=40&sort=price-desc");
  });
});

describe("offeredOptions", () => {
  const option = (name: string, values: Record<string, number>, swatch: string | null = null) => ({
    name,
    values: Object.entries(values).map(([value, count]) => ({ name: value, swatch, count })),
  });
  const color = option("Color", { Pine: 1 }, "#2F6A5C");
  const size = option("Size", { "30 ml": 1, "50 ml": 3 });
  const finish = option("Finish", { Walnut: 1, Ash: 1 });

  it("has colors everywhere, and in one department what its products share", () => {
    expect(offeredOptions([color, size, finish], [], true)).toEqual([color, size]);
    expect(offeredOptions([color, size, finish], [], false)).toEqual([color]);
  });

  it("keeps a value that's already in the address", () => {
    expect(offeredOptions([color, size], ["Size:30 ml"], false)).toEqual([color, option("Size", { "30 ml": 1 })]);
  });
});

describe("activeFilterCount", () => {
  it("counts options, facts, deals, availability and the price range, not categories, search or sort", () => {
    expect(activeFilterCount(parseProductFilters({ q: "lamp", sort: "price-asc" }))).toBe(0);
    expect(activeFilterCount(parseProductFilters({ category: ["1", "2"], option: "Color:Oat", fact: "Material:Wool", sale: "1", inStock: "1", min: "5", max: "10" }))).toBe(5);
  });
});

describe("clearedFilters", () => {
  it("takes every filter off but keeps the categories, search and sort", () => {
    const filters = parseProductFilters({ q: "lamp", category: ["1", "2"], option: "Color:Oat", fact: "Material:Wool", sale: "1", inStock: "1", min: "5", max: "30", sort: "price-asc", page: "3" });
    expect(productFiltersHref(clearedFilters(filters))).toBe("/products?q=lamp&category=1&category=2&sort=price-asc");
  });
});

describe("canonicalProductsHref", () => {
  const canonical = (params: Record<string, string>) => canonicalProductsHref(parseProductFilters(params));

  it("keeps the address of a whole list and its pages", () => {
    expect(canonical({ category: "2", page: "3" })).toBe("/products?category=2&page=3");
    expect(canonical({ sale: "1" })).toBe("/products?sale=1");
  });

  it("points a search, a sort or a narrowed list at the one it comes from", () => {
    expect(canonical({ q: "ink", sort: "price-asc" })).toBe("/products");
    expect(canonical({ category: "2", min: "5", page: "3" })).toBe("/products?category=2");
  });
});
