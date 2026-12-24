"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { QuantityStepper } from "@/components/shared/QuantityStepper";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/cart/CartProvider";
import { StoreLink } from "@/components/shared/StoreLink";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import type { ProductDetail } from "@/lib/api/types";
import { formatMoneyBrief } from "@/lib/money";
import { currentPath } from "@/lib/sign-in-path";
import { useVariant } from "./use-variant";

// Adding opens the bag drawer with the item highlighted. While something is still to choose, the button leads there.
// On a phone it rests on the bottom of the screen for as long as the product is on it.
export function ProductPurchase({ product }: { product: ProductDetail }) {
  const cart = useCart();
  const { isDemo } = useStoreBrand();
  const here = currentPath(usePathname(), useSearchParams());
  const { variant, picked, stock } = useVariant(product);
  const [wanted, setWanted] = useState(1);
  const [adding, setAdding] = useState(false);
  const soldOut = stock <= 0;
  const open = picked.indexOf(null);
  const max = Math.min(variant.stock, 99);
  // Another pick can have fewer left than were wanted
  const quantity = Math.min(wanted, max);

  const add = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    setAdding(true);
    const added = await cart.add(variant.id, quantity);
    setAdding(false);
    if (added) {
      cart.openCart(variant.id, button);
      setWanted(1);
    }
  };

  const choose = () => {
    const first = document.querySelector<HTMLInputElement>(`#option-${open} input:enabled`);
    first?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
    first?.closest("fieldset")?.scrollIntoView({ block: "center" });
  };

  if (!cart.canShop) {
    return (
      <div className="mt-7 grid justify-items-start gap-4 rounded-field bg-surface-3 px-5 py-4 text-[15px] text-muted-foreground">
        <p>
          You&apos;re signed in as an admin, and admin accounts don&apos;t buy from the store.
          {!isDemo && " To try checkout, open the store in a private window and shop as a guest."}
        </p>
        {isDemo && (
          <Button asChild size="pill">
            <StoreLink href={here}>Open the store</StoreLink>
          </Button>
        )}
      </div>
    );
  }

  const choice = product.options[open]?.name.toLowerCase();
  return (
    <div className="flex gap-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-lg:order-last max-lg:-mx-5 max-lg:mt-5 max-lg:border-t max-lg:bg-background max-lg:px-5 max-lg:py-3 lg:mt-7">
      {!soldOut && open < 0 && <QuantityStepper value={quantity} onChange={setWanted} max={max} label={`Quantity of ${product.name}`} className="bg-card" />}
      <Button size="pill" onClick={open < 0 ? add : choose} disabled={soldOut} loading={adding} className="h-14.5 min-w-0 flex-1 px-4 text-[17px] disabled:bg-surface-3 disabled:text-muted-foreground disabled:opacity-100">
        {soldOut ? "Sold out" : open < 0 ? `Add to bag, ${formatMoneyBrief(variant.priceCents * quantity)}` : `Choose ${/^[aeiou]/.test(choice) ? "an" : "a"} ${choice}`}
      </Button>
    </div>
  );
}
