"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import type { Cart, CartLine } from "@/lib/api/types";
import { emptyCart, withQuantity } from "@/lib/cart";
import { changeGuestCart, guestCartKey, inTurn, priceGuestCart, readGuestCart, takeOutBought, writeGuestCart, type GuestLine } from "@/lib/guest-cart";
import { saveGuestDetails } from "@/lib/guest-checkout";
import { useCurrentUser } from "../CurrentUserProvider";
import { toast } from "../ui/use-toast";

type CartContextValue = {
  // False for admins: their accounts run the store and don't buy from it, so the store offers them no bag
  canShop: boolean;
  // Null until the first answer from the API
  cart: Cart | null;
  // That first answer didn't come, so there's nothing to show until `refresh` works
  loadFailed: boolean;
  itemCount: number;
  // `quiet` is for a caller that says itself what was refused
  add: (variantId: number, quantity?: number, quiet?: boolean) => Promise<boolean>;
  setQuantity: (variantId: number, quantity: number) => Promise<boolean>;
  remove: (variantId: number) => Promise<boolean>;
  // The line removed last and where it was, until it's put back or the cart closes, so the cart can offer
  // Undo in place
  lastRemoved: { line: CartLine; index: number } | null;
  undoRemove: () => Promise<boolean>;
  refresh: () => Promise<void>;
  // After paying: a guest's details leave the tab, and what was bought leaves the bag. The API already took it out of
  // a customer's; a guest's is in this browser.
  forgetBought: (paymentIntentId: string, variantIds: number[]) => Promise<void>;
  // The cart drawer, opened by the cart button and after adding something (which it highlights)
  isOpen: boolean;
  justAdded: number | null;
  // `opener` is the button to give focus back to on close. An add button passes itself, because not every
  // browser focuses a button that's clicked.
  openCart: (justAdded?: number, opener?: HTMLElement | null) => void;
  openedFrom: RefObject<HTMLElement | null>;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

// The cart for the whole site. A signed-in customer's cart lives in the API. When a guest signs in (or
// signs up), the cart they built in this browser is merged into their account's cart, then cleared here.
export function CartProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const signedIn = user !== null;
  const canShop = !user?.isAdmin;
  const [cart, setCart] = useState<Cart | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [justAdded, setJustAdded] = useState<number | null>(null);
  const [lastRemoved, setLastRemoved] = useState<CartContextValue["lastRemoved"]>(null);

  // The cart as last confirmed by the API, to fall back to when a change it was shown early is refused
  const confirmed = useRef<Cart | null>(null);
  const show = useCallback((next: Cart) => {
    confirmed.current = next;
    setCart(next);
    setLoadFailed(false);
  }, []);

  // The cart as it is now, or null when the API can't answer (the cart shown stays as it was)
  const load = useCallback(() => inTurn(async (): Promise<Cart | null> => {
    // A bag built before signing in as an admin stays in this browser for when they sign out
    if (!canShop) return emptyCart;
    const guestLines = readGuestCart();

    if (signedIn) {
      const { data } = guestLines.length > 0
        ? await api.POST("/api/cart/merge", { body: { items: guestLines } })
        : await api.GET("/api/cart");
      if (data && guestLines.length > 0) writeGuestCart([]);
      return data ?? null;
    }

    return priceGuestCart(guestLines);
  }), [signedIn, canShop]);

  const refresh = useCallback(async () => {
    setLoadFailed(false);
    const loaded = await load();
    if (loaded) show(loaded);
    else setLoadFailed(true);
  }, [load, show]);

  const forgetBought = useCallback(async (paymentIntentId: string, variantIds: number[]) => {
    saveGuestDetails(null);
    if (!signedIn) await inTurn(async () => takeOutBought(paymentIntentId, variantIds));
    await refresh();
  }, [signedIn, refresh]);

  // On first load, and again when the visitor signs in or out. An answer that arrives after that
  // changed again is dropped, so it can't overwrite the newer cart.
  useEffect(() => {
    let current = true;
    void load().then((loaded) => {
      if (!current) return;
      if (loaded) show(loaded);
      else setLoadFailed(true);
    });
    return () => {
      current = false;
    };
  }, [load, show]);

  // Another tab changed the guest's cart
  useEffect(() => {
    if (signedIn) return;
    const follow = (event: StorageEvent) => {
      if (event.key === guestCartKey) void refresh();
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [signedIn, refresh]);

  // A refused change puts back the cart the API last confirmed and says why
  const refused = useCallback((description: string, quiet = false) => {
    if (confirmed.current) setCart(confirmed.current);
    if (!quiet) toast({ title: "Couldn't update your bag", description, variant: "destructive" });
    return false;
  }, []);

  // Every signed-in change answers with the whole cart, so the page shows exactly what the API saved
  const applied = useCallback((data: Cart | undefined, error: unknown, quiet?: boolean): boolean => {
    if (!data) return refused(problemMessage(error), quiet);
    show(data);
    return true;
  }, [refused, show]);

  const changeAsGuest = useCallback(async (variantId: number, change: (lines: GuestLine[]) => GuestLine[], quiet?: boolean): Promise<boolean> => {
    const priced = await changeGuestCart(variantId, change);
    if (!priced) return refused(problemMessage(undefined), quiet);

    const line = priced.lines.find((l) => l.variantId === variantId);
    if (line?.issue) return refused(issueMessage(line), quiet);

    show(priced);
    return true;
  }, [refused, show]);

  const add = useCallback(async (variantId: number, quantity = 1, quiet?: boolean) => {
    if (!signedIn) {
      return changeAsGuest(variantId, (lines) =>
        lines.some((l) => l.variantId === variantId)
          ? lines.map((l) => (l.variantId === variantId ? { ...l, quantity: l.quantity + quantity } : l))
          : [...lines, { variantId, quantity }], quiet);
    }

    const { data, error } = await inTurn(() => api.POST("/api/cart/items", { body: { variantId, quantity } }));
    return applied(data, error, quiet);
  }, [signedIn, changeAsGuest, applied]);

  // Quantities change on screen straight away; the API's answer then replaces the guess
  const setQuantity = useCallback(async (variantId: number, quantity: number) => {
    setCart((current) => (current ? withQuantity(current, variantId, quantity) : current));

    if (!signedIn) {
      return changeAsGuest(variantId, (lines) => lines.map((l) => (l.variantId === variantId ? { ...l, quantity } : l)));
    }

    const { data, error } = await inTurn(() => api.PUT("/api/cart/items/{variantId}", {
      params: { path: { variantId } },
      body: { quantity },
    }));
    return applied(data, error);
  }, [signedIn, changeAsGuest, applied]);

  const remove = useCallback(async (variantId: number) => {
    const lines = confirmed.current?.lines ?? [];
    const index = lines.findIndex((l) => l.variantId === variantId);
    setCart((current) => (current ? withQuantity(current, variantId, 0) : current));
    setLastRemoved(index < 0 ? null : { line: lines[index], index });

    let done: boolean;
    if (!signedIn) {
      done = await changeAsGuest(variantId, (lines) => lines.filter((l) => l.variantId !== variantId));
    } else {
      const { data, error } = await inTurn(() => api.DELETE("/api/cart/items/{variantId}", { params: { path: { variantId } } }));
      done = applied(data, error);
    }

    if (!done) setLastRemoved(null);
    return done;
  }, [signedIn, changeAsGuest, applied]);

  const undoRemove = useCallback(async () => {
    if (!lastRemoved) return false;
    const { variantId, quantity } = lastRemoved.line;
    const done = await add(variantId, quantity);
    if (done) {
      setLastRemoved(null);
      setJustAdded(variantId);
    }
    return done;
  }, [lastRemoved, add]);

  const openedFrom = useRef<HTMLElement | null>(null);
  const openCart = useCallback((added?: number, opener?: HTMLElement | null) => {
    openedFrom.current = opener ?? null;
    setJustAdded(added ?? null);
    setLastRemoved(null);
    setIsOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsOpen(false);
    setJustAdded(null);
    setLastRemoved(null);
  }, []);

  const value = useMemo<CartContextValue>(() => ({
    canShop,
    cart,
    loadFailed,
    itemCount: cart?.itemCount ?? 0,
    add,
    setQuantity,
    remove,
    lastRemoved,
    undoRemove,
    refresh,
    forgetBought,
    isOpen,
    justAdded,
    openCart,
    openedFrom,
    closeCart,
  }), [canShop, cart, loadFailed, add, setQuantity, remove, lastRemoved, undoRemove, refresh, forgetBought, isOpen, justAdded, openCart, closeCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}

// Why a line can't be bought as it is, for the cart and toasts
export function issueMessage(line: CartLine): string {
  switch (line.issue) {
    case "unavailable":
      return "This item is no longer sold.";
    case "out_of_stock":
      return "Sold out.";
    case "not_enough_stock":
      return `Only ${line.stock} left.`;
    default:
      return "";
  }
}
