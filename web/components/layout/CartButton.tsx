"use client";

import { useCart } from "@/components/cart/CartProvider";

// The item count is announced when it changes
export function CartButton() {
  const { canShop, cart, loadFailed, itemCount, openCart } = useCart();
  const label = !cart ? (loadFailed ? "Bag, couldn't be loaded" : "Bag") : itemCount === 1 ? "Bag, 1 item" : `Bag, ${itemCount} items`;

  if (!canShop) return null;

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => openCart()}
        className="ml-1 inline-flex h-10.5 items-center gap-2 rounded-button bg-primary px-4.5 text-[15px] font-medium text-primary-foreground transition-colors duration-[120ms] hover:bg-primary/85"
      >
        Bag{" "}
        {itemCount > 0 && (
          // Keyed by the count, so it pops each time it changes
          <span key={itemCount} className="tabular-nums opacity-65 duration-200 animate-in zoom-in-75">
            {itemCount}
          </span>
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {itemCount > 0 ? `${label.replace("Bag, ", "")} in your bag` : ""}
      </span>
    </>
  );
}
