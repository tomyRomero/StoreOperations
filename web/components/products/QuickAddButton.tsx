"use client";

import { useState } from "react";
import Link from "next/link";
import { LoaderCircle, Plus } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import type { Product } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type Props = {
  product: Product;
  className?: string;
  // Following the link from the drawer closes it
  onNavigate?: () => void;
};

const look =
  "z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 hover:scale-108 active:scale-95 disabled:opacity-70";
const plus = <Plus className="size-5" aria-hidden />;

// The "+" on a product card: adds one, then opens the bag drawer with it highlighted. The cart checks
// stock with the API and says why when it can't add. A product with several variants has to be picked
// first, so there it's a link to its page. A sold-out one keeps its place, faded.
export function QuickAddButton({ product: { id, name, stock, variantId }, className, onNavigate }: Props) {
  const cart = useCart();
  const [busy, setBusy] = useState(false);

  if (!cart.canShop) return null;

  if (stock <= 0) {
    return (
      <span aria-hidden className={cn(look, "pointer-events-none bg-surface-3 text-muted-foreground", className)}>
        {plus}
      </span>
    );
  }

  if (variantId === null) {
    return (
      <Link href={`/products/${id}`} onClick={onNavigate} aria-label={`Choose options for ${name}`} className={cn(look, className)}>
        {plus}
      </Link>
    );
  }

  const add = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (busy) return;
    const button = event.currentTarget;
    setBusy(true);
    const added = await cart.add(variantId);
    setBusy(false);
    if (added) cart.openCart(variantId, button);
  };

  return (
    <button type="button" onClick={add} aria-disabled={busy} aria-busy={busy || undefined} aria-label={`Add ${name} to bag`} className={cn(look, className)}>
      {busy ? <LoaderCircle className="size-4.5 animate-spin" aria-hidden /> : plus}
    </button>
  );
}
