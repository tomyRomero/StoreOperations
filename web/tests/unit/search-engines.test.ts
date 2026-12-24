import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/data/catalog", () => ({
  getCategories: async () => [{ id: 7 }],
  getProducts: async ({ page }: { page: number }) => ({ items: [{ id: page * 10 }], totalPages: 3 }),
}));

// The site's address is read once, when the code loads
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_URL", "https://store.example");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const robots = async () => (await import("@/app/robots")).default();
const sitemap = async () => (await import("@/app/sitemap")).default();

describe("what search engines are told", () => {
  it("keeps them out of the console, accounts and checkout", async () => {
    expect(await robots()).toMatchObject({
      rules: { disallow: expect.arrayContaining(["/admin", "/account", "/checkout"]) },
      sitemap: "https://store.example/sitemap.xml",
    });
  });

  it.each(["true", "True"])("keeps them out of a demo altogether (Demo__Enabled=%s)", async (setting) => {
    vi.stubEnv("Demo__Enabled", setting);
    expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("lists the categories and the products of every page", async () => {
    const urls = (await sitemap()).map(({ url }) => url.replace("https://store.example", ""));
    expect(urls).toEqual(expect.arrayContaining(["/", "/products?category=7", "/products/10", "/products/20", "/products/30"]));
  });

  it("gives no address when a live store hasn't set its own", async () => {
    vi.stubEnv("SITE_URL", undefined);
    expect((await robots()).sitemap).toBeUndefined();
    expect(await sitemap()).toEqual([]);
  });
});
