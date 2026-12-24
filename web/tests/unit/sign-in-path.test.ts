import { describe, expect, it } from "vitest";
import { currentPath, safeReturnPath, signInPath } from "@/lib/sign-in-path";

describe("signInPath", () => {
  it("comes back to the page, query string included", () => {
    expect(signInPath("/ordersuccess?payment_intent=pi_1")).toBe("/sign-in?callbackUrl=%2Fordersuccess%3Fpayment_intent%3Dpi_1");
  });
});

describe("currentPath", () => {
  it("keeps the query, so the page comes back as it was", () => {
    expect(currentPath("/products", new URLSearchParams("q=lamp&sort=price-asc"))).toBe("/products?q=lamp&sort=price-asc");
    expect(currentPath("/cart", new URLSearchParams())).toBe("/cart");
  });
});

describe("safeReturnPath", () => {
  it.each(["/cart", "/account/orders/7K3M9Q2A", "/products?categories=1,2", "/products?q=a%2Fb#results"])("keeps the site's own path %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  // A crafted sign-in link must not send someone to another site after they sign in
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    // Browsers drop tabs and new lines, which leaves //evil.example
    "/\t/evil.example",
    "/\n/evil.example",
    "/\t\\evil.example",
    // Resolves to the path //evil.example
    "/.//evil.example",
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ])("sends %j home instead", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });
});
