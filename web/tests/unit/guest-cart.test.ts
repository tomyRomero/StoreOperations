import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Cart, CartLine } from "@/lib/api/types";
import { changeGuestCart, guestCartKey, readGuestCart, takeOutBought, type GuestLine } from "@/lib/guest-cart";

const preview = vi.hoisted(() => vi.fn<(path: string, options: { body: { items: GuestLine[] } }) => Promise<{ data?: Partial<Cart> }>>());
vi.mock("@/lib/api/browser", () => ({ api: { POST: preview } }));

const add = (variantId: number) => changeGuestCart(variantId, (lines) => [...lines, { variantId, quantity: 1 }]);

// The API's answer: every line it was sent, with one of them sold out if the test says so
const priced = (items: GuestLine[], soldOut?: number) => ({
  data: { lines: items.map((item) => ({ ...item, issue: item.variantId === soldOut ? "out_of_stock" : null }) as CartLine) },
});

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  preview.mockReset().mockImplementation(async (_, { body }) => priced(body.items));
});

describe("readGuestCart", () => {
  it("reads a cart saved by product, whose number its first variant took over", async () => {
    localStorage.setItem(guestCartKey, JSON.stringify([{ productId: 7, quantity: 2 }]));
    await add(9);

    expect(readGuestCart()).toEqual([
      { variantId: 7, quantity: 2 },
      { variantId: 9, quantity: 1 },
    ]);
  });
});

describe("changeGuestCart", () => {
  it("keeps every change when they follow each other before the API answers", async () => {
    await Promise.all([add(1), add(2), add(3)]);

    expect(readGuestCart().map((line) => line.variantId)).toEqual([1, 2, 3]);
  });

  it("saves nothing that can't be bought or priced, and goes on with the next change", async () => {
    preview.mockResolvedValueOnce({}).mockImplementationOnce(async (_, { body }) => priced(body.items, 2));

    const [unanswered, soldOut] = await Promise.all([add(1), add(2), add(3)]);

    expect(unanswered).toBeNull();
    expect(soldOut?.lines[0].issue).toBe("out_of_stock");
    expect(readGuestCart()).toEqual([{ variantId: 3, quantity: 1 }]);
  });
});

describe("takeOutBought", () => {
  it("takes out what a payment bought once, and leaves the same added again since", async () => {
    await Promise.all([add(1), add(2)]);
    takeOutBought("pi_1", [1]);
    expect(readGuestCart().map((line) => line.variantId)).toEqual([2]);

    await add(1);
    takeOutBought("pi_1", [1]);
    expect(readGuestCart().map((line) => line.variantId)).toEqual([2, 1]);
  });
});
