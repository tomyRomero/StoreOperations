"use client";

import Link from "next/link";
import { OrderTotals } from "@/components/checkout/OrderLines";
import { useCurrentUser } from "@/components/CurrentUserProvider";
import { Button } from "@/components/ui/button";
import type { Cart } from "@/lib/api/types";
import { bagTotals, cartSavings, type ShippingSettings } from "@/lib/cart";
import { formatMoneyBrief } from "@/lib/money";
import { signInPath } from "@/lib/sign-in-path";

type Props = {
  cart: Cart;
  shipping: ShippingSettings;
  // Whether the store lets shoppers check out without an account
  guestCheckout: boolean;
  onNavigate?: () => void;
};

// The sums and the way to checkout. Tax depends on the address, so checkout adds it. Guests check out
// with their email and address, or, when the store asks for an account, sign in first and come back to
// the bag, which then holds what they picked as a guest.
export function CartSummary({ cart, shipping, guestCheckout, onNavigate }: Props) {
  const user = useCurrentUser();
  const savings = cartSavings(cart);
  const mustSignIn = !user && !guestCheckout;

  return (
    <div className="grid gap-4">
      {/* With everything in it sold out there's nothing to add up or ship */}
      {cart.itemCount > 0 && <OrderTotals totals={bagTotals(cart.subtotalCents, shipping)} />}
      {savings > 0 && <p className="-mt-2 text-[15px] text-sale">{formatMoneyBrief(savings)} less than the regular prices</p>}
      {cart.canCheckout || mustSignIn ? (
        <Button asChild size="pill">
          {/* A customer with a default address goes straight to payment */}
          <Link href={mustSignIn ? signInPath("/cart") : user ? "/checkout" : "/address"} onClick={onNavigate}>
            {mustSignIn ? "Sign in to check out" : "Check out"}
          </Link>
        </Button>
      ) : (
        <>
          <p className="text-[15px] font-medium text-warning">Fix the marked items to check out.</p>
          <Button size="pill" disabled>
            Check out
          </Button>
        </>
      )}
    </div>
  );
}
