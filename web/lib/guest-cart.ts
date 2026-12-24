import { api } from "./api/browser";
import type { Cart } from "./api/types";
import { emptyCart } from "./cart";

// A guest's cart is only variant ids and quantities, kept in this browser. The API prices it, so it
// never shows a stale price or promises stock that's gone.
export type GuestLine = { variantId: number; quantity: number };

export const guestCartKey = "storeops-cart";

// The cart as stored in this browser. localStorage can be missing or full (private windows); the cart
// then simply starts empty.
export function readGuestCart(): GuestLine[] {
  try {
    const stored = JSON.parse(localStorage.getItem(guestCartKey) ?? "[]");
    if (!Array.isArray(stored)) return [];
    // A cart saved before products had variants holds a productId, the number that product's variant took over
    return stored
      .map((l) => ({ variantId: l?.variantId ?? l?.productId, quantity: l?.quantity }))
      .filter((l) => Number.isInteger(l.variantId) && Number.isInteger(l.quantity));
  } catch {
    return [];
  }
}

export function writeGuestCart(lines: GuestLine[]) {
  try {
    if (lines.length === 0) localStorage.removeItem(guestCartKey);
    else localStorage.setItem(guestCartKey, JSON.stringify(lines));
  } catch {
    // Nothing to do: the cart just won't survive a reload in this browser
  }
}

// Once for each payment, so opening its confirmation again leaves what was added since
export function takeOutBought(paymentIntentId: string, variantIds: number[]) {
  const key = `storeops-paid-${paymentIntentId}`;
  try {
    if (localStorage.getItem(key)) return;
    writeGuestCart(readGuestCart().filter((line) => !variantIds.includes(line.variantId)));
    localStorage.setItem(key, "1");
  } catch {
    // Without storage there's no bag to take anything out of
  }
}

// Null when the API can't answer
export async function priceGuestCart(lines: GuestLine[]): Promise<Cart | null> {
  if (lines.length === 0) return emptyCart;
  const { data } = await api.POST("/api/cart/preview", { body: { items: lines } });
  return data ?? null;
}

// Everything done to the cart takes its turn, so each change starts from what the one before it saved,
// however quickly they follow each other
let lastTurn: Promise<unknown> = Promise.resolve();

export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const turn = lastTurn.then(work);
  lastTurn = turn.catch(() => undefined);
  return turn;
}

// Checks a change to one line with the API, by the same stock rules as a customer's cart, and saves it
// here unless that line can't be bought. Answers with the cart as changed, or null when the API can't.
export function changeGuestCart(variantId: number, change: (lines: GuestLine[]) => GuestLine[]): Promise<Cart | null> {
  return inTurn(async () => {
    const lines = change(readGuestCart());
    const priced = await priceGuestCart(lines);
    if (priced && !priced.lines.some((line) => line.variantId === variantId && line.issue)) writeGuestCart(lines);
    return priced;
  });
}
