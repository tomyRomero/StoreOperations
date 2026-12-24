"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ErrorState } from "@/components/shared/ErrorState";
import { Message } from "@/components/shared/Message";
import { StoreLink } from "@/components/shared/StoreLink";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { Button } from "@/components/ui/button";
import { countOfItems, type ShippingSettings } from "@/lib/cart";
import { CartLines } from "./CartLines";
import { useCart } from "./CartProvider";
import { bagColumns, CartSkeleton } from "./CartSkeleton";
import { CartSummary } from "./CartSummary";
import { EmptyCart } from "./EmptyCart";
import { FreeShippingMeter } from "./FreeShippingMeter";
import { RemovedNotice } from "./RemovedNotice";
import { ShippingNudges } from "./ShippingNudges";

type Props = {
  shipping: ShippingSettings;
  lowStockThreshold: number;
  guestCheckout: boolean;
};

// The bag as a page, for links to /cart and for coming back after sign-in
export function CartPageContents({ shipping, lowStockThreshold, guestCheckout }: Props) {
  const { isDemo } = useStoreBrand();
  const { canShop, cart, itemCount, loadFailed, refresh, closeCart } = useCart();

  // A line removed or put back here is old news once the shopper leaves
  useEffect(() => closeCart, [closeCart]);

  if (!canShop) {
    return (
      <Message
        heading="h1"
        title="Admin accounts don't shop"
        action={
          <Button asChild size="pill">
            {isDemo ? <StoreLink>Open the store</StoreLink> : <Link href="/admin">Go to the console</Link>}
          </Button>
        }
      >
        {isDemo ? "Open the store without the admin account to try checkout." : "To try checkout, open the store in a private window and shop as a guest."}
      </Message>
    );
  }

  return (
    <>
      <h1 className="mb-6 text-h1 lg:mb-8">Your bag</h1>
      {!cart && loadFailed ? (
        <ErrorState title="We couldn't load your bag" onRetry={() => void refresh()} />
      ) : !cart ? (
        <CartSkeleton />
      ) : cart.lines.length === 0 ? (
        <>
          <RemovedNotice />
          <EmptyCart />
        </>
      ) : (
        <>
          <div className={bagColumns}>
            <section aria-labelledby="bag-items-heading">
              <h2 id="bag-items-heading" className="sr-only">
                Items
              </h2>
              <FreeShippingMeter subtotalCents={cart.subtotalCents} settings={shipping} />
              <CartLines lines={cart.lines} size="lg" />
            </section>
            <section aria-labelledby="bag-summary-heading" className="grid gap-4 rounded-card border bg-card p-5 lg:sticky lg:top-24 lg:p-6.5">
              <h2 id="bag-summary-heading" className="text-h3">
                {countOfItems(itemCount)}
              </h2>
              <CartSummary cart={cart} shipping={shipping} guestCheckout={guestCheckout} />
            </section>
          </div>
          <ShippingNudges shipping={shipping} lowStockThreshold={lowStockThreshold} />
        </>
      )}
    </>
  );
}
