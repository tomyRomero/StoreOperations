import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { addSomethingToBag, admin, emailField, fillAddress, signIn, uniqueEmail } from "./support/store";

// What the content policy made the browser refuse, on every page and frame
async function refusals(context: BrowserContext): Promise<string[]> {
  const refused: string[] = [];
  await context.exposeBinding("refused", ({ page }, what: string) => refused.push(`${new URL(page.url()).pathname}: ${what}`));
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", ({ effectiveDirective, blockedURI }) => {
      (window as unknown as { refused: (what: string) => void }).refused(`${effectiveDirective} ${blockedURI}`);
    });
  });
  return refused;
}

test("shopping up to Stripe's card form stays within the content policy", { tag: "@stripe" }, async ({ page, context }) => {
  const refused = await refusals(context);

  for (const path of ["/", "/about", "/contact", "/sign-in", "/sign-up", "/cart"]) await page.goto(path, { waitUntil: "load" });
  await addSomethingToBag(page);
  await page.getByRole("dialog", { name: /Your bag/ }).getByRole("link", { name: "Check out" }).click();
  await emailField(page).fill(uniqueEmail("guest"));
  await fillAddress(page);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.frameLocator('iframe[title*="Secure payment"]').first().locator('input[name="number"]')).toBeVisible({ timeout: 60_000 });

  expect(refused).toEqual([]);
});

test("the storefront preview shows unsaved changes on every page, within the content policy", async ({ page, context }) => {
  const refused = await refusals(context);
  await signIn(page, admin);
  for (const path of ["/admin", "/admin/orders", "/admin/products/new"]) await page.goto(path, { waitUntil: "load" });

  await page.goto("/admin/storefront");
  const unsaved = `North and Pine ${Date.now()}`;
  await page.getByLabel("Store name").fill(unsaved);
  const preview = page.frameLocator('iframe[title="Preview of the store with your changes"]');
  for (const label of ["Home", "About", "Contact", "Shop"]) {
    await page.getByRole("combobox", { name: /^Page/ }).selectOption(label);
    await expect(preview.getByRole("contentinfo").getByText(`${new Date().getFullYear()} ${unsaved}`)).toBeVisible();
  }

  expect(refused).toEqual([]);
});

test("a new accent color shows in the store without a reload", async ({ page, context }) => {
  const refused = await refusals(context);
  await signIn(page, admin);
  await page.goto("/admin/storefront");
  const own = await page.getByLabel("Any color").inputValue();
  await publishAccent(page, own === "#0E7C5A" ? "#B8168F" : "#0E7C5A");

  try {
    await page.getByRole("link", { name: "View store" }).click();
    await expect(page).toHaveURL(/\/$/);
    const shown = await accentOf(page);
    await page.reload();
    expect(shown).toBe(await accentOf(page));
    expect(refused).toEqual([]);
  } finally {
    await page.goto("/admin/storefront");
    await publishAccent(page, own);
  }
});

async function publishAccent(page: Page, color: string) {
  await page.getByLabel("Any color").fill(color);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  // Says so once the console has loaded the published store
  await expect(page.getByRole("button", { name: "Published", exact: true })).toBeVisible();
}

function accentOf(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent"));
}

test("a form sent without scripts keeps what was typed out of the address", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/sign-in");
  await emailField(page).fill("ada@example.test");
  await page.getByLabel("Password", { exact: true }).fill("not-a-real-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByText(/need JavaScript/)).toBeVisible();
});

test("Add to bag says when the store can't be reached, and works once it can", async ({ page, context }) => {
  await page.goto("/products?inStock=1");
  const add = page.getByRole("button", { name: /^Add .+ to bag$/ }).first();
  await expect(add).toBeVisible();

  await context.setOffline(true);
  await add.click();
  await expect(page.getByText(/couldn't reach the store/i).first()).toBeVisible();

  await context.setOffline(false);
  await add.click();
  await expect(page.getByRole("dialog", { name: /Your bag/ })).toBeVisible();
});
