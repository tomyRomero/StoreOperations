"use client";

import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import type { OrderLine } from "@/lib/api/types";
import { lineTitle } from "@/lib/cart";

// Adds an order's items to the bag again, in the same quantities. Lines that can't be bought now (sold
// out, fewer left, no longer sold) are named together, and the rest are still added.
export function BuyAgainButton({ lines }: { lines: OrderLine[] }) {
  const cart = useCart();
  const [adding, setAdding] = useState(false);

  const buyAgain = async (button: HTMLButtonElement) => {
    setAdding(true);
    const refused: OrderLine[] = [];
    for (const line of lines) {
      if (!(await cart.add(line.variantId, line.quantity, true))) refused.push(line);
    }
    setAdding(false);
    if (refused.length > 0) toast({ title: "Couldn't add everything to your bag", description: `Not added: ${refused.map(lineTitle).join("; ")}`, variant: "destructive" });
    if (refused.length < lines.length) cart.openCart(undefined, button);
  };

  if (!cart.canShop) return null;

  return (
    <Button size="pill" variant="glass" loading={adding} onClick={(event) => void buyAgain(event.currentTarget)}>
      Buy it again
    </Button>
  );
}
