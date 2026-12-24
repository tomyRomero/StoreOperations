import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { addSomethingToBag, admin, demoPassword, shippingAddress, signIn, uniqueEmail } from "./support/store";

const customer = { email: "customer@example.test", password: demoPassword };

// Movement is off, so no page is checked halfway through fading in
test.use({ contextOptions: { reducedMotion: "reduce" } });

// What the checker finds wrong on each of these pages: contrast, names, roles, headings, landmarks
async function expectNoFaults(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const faults = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target, failureSummary }) => `${target} ${failureSummary}`).join("\n")}`);
    expect.soft(faults, path).toEqual([]);
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`in ${colorScheme}`, () => {
    test.use({ colorScheme });

    test("a visitor's pages can be read and used by everyone", async ({ page }) => {
      await addSomethingToBag(page);
      const product = await page.getByRole("main").locator('a[href^="/products/"]').first().getAttribute("href");
      await expectNoFaults(page, ["/", "/products", product!, "/cart", "/address", "/sign-in"]);
    });

    test("so can a customer's account", async ({ page }) => {
      await signIn(page, customer);
      await expectNoFaults(page, ["/account"]);
    });

    test("and the console", async ({ page }) => {
      await signIn(page, admin);
      await page.goto("/admin/products");
      const product = await page.getByRole("main").locator('a[href^="/admin/products/"]:not([href$="/new"])').first().getAttribute("href");
      await expectNoFaults(page, ["/admin", "/admin/orders", product!]);
    });
  });
}

test("a purchase needs no mouse up to the payment", async ({ page }) => {
  await page.goto("/products?q=cable+sweater");
  await tabTo(page, page.getByRole("link", { name: "Skip to content" }));
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("main").locator('a[href^="/products/"]').first());
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/products\/\d+/);

  // Nobody has picked a size yet, so the button leads to the sizes first
  await tabTo(page, page.getByRole("button", { name: "Choose a size" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "XS" })).toBeFocused();
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("button", { name: /^Add to bag/ }));
  await page.keyboard.press("Enter");
  const bag = page.getByRole("dialog", { name: /Your bag/ });
  await expect(bag).toBeVisible();
  await tabTo(page, bag.getByRole("link", { name: "Check out" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/address$/);

  const main = page.getByRole("main");
  await tabTo(page, main.getByLabel("Email", { exact: true }));
  await page.keyboard.type(uniqueEmail("guest"));
  await tabTo(page, page.getByLabel("Full name"));
  await page.keyboard.type(shippingAddress.name);
  await tabTo(page, page.getByLabel("Street address"));
  await page.keyboard.type(shippingAddress.line1);
  await tabTo(page, page.getByLabel("City"));
  await page.keyboard.type(shippingAddress.city);
  await tabTo(page, page.getByRole("combobox", { name: "State" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.type(shippingAddress.state);
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByLabel("ZIP code"));
  await page.keyboard.type(shippingAddress.zip);
  await tabTo(page, page.getByRole("button", { name: "Continue to payment" }));
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole("heading", { name: "Payment", exact: true })).toBeFocused();
});

// Tab until this has the focus
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 80; presses++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) return expect(target).toBeInViewport();
  }
  throw new Error(`The Tab key doesn't reach ${target}`);
}
