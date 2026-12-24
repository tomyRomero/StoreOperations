"use client";

import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { lineTitle, type ShippingSettings } from "@/lib/cart";
import { CartLines } from "./CartLines";
import { useCart } from "./CartProvider";
import { CartSummary } from "./CartSummary";
import { EmptyCart } from "./EmptyCart";
import { FreeShippingMeter } from "./FreeShippingMeter";
import { RemovedNotice } from "./RemovedNotice";
import { ShippingNudge } from "./ShippingNudges";

// The bag in a panel. Radix keeps focus inside and Esc closes it; focus then goes back to the button
// that opened it (an add button passes itself, see openCart).
export function CartDrawer({ shipping, guestCheckout }: { shipping: ShippingSettings; guestCheckout: boolean }) {
  const { cart, loadFailed, refresh, isOpen, justAdded, closeCart, openCart, openedFrom } = useCart();
  const added = justAdded !== null ? cart?.lines.find((line) => line.variantId === justAdded) : undefined;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? openCart() : closeCart())}>
      <SheetContent
        side="right"
        className="w-full gap-0 border-0 shadow-[-40px_0_100px_var(--shadow)] sm:max-w-[468px] sm:rounded-none outline-none [&>button]:top-5.5 [&>button]:border-transparent [&>button]:text-foreground"
        onOpenAutoFocus={(event) => {
          // Radix would pick the first line's "One less"
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          const opener = openedFrom.current;
          if (!opener?.isConnected) return;
          event.preventDefault();
          opener.focus({ preventScroll: true });
        }}
      >
        <SheetTitle className="shrink-0 px-5 pb-3.5 pt-5 text-[28px] font-semibold tracking-[-0.045em] sm:px-6.5">Your bag</SheetTitle>
        <SheetDescription className="sr-only" role="status">
          {added && `Added ${lineTitle(added)}`}
        </SheetDescription>

        {!cart && loadFailed ? (
          <ErrorState title="We couldn't load your bag" onRetry={() => void refresh()} className="mx-6" />
        ) : !cart ? (
          <div className="grid gap-4 px-5 py-6 sm:px-6.5" role="status" aria-busy="true" aria-label="Loading your bag">
            {[0, 1].map((n) => (
              <div key={n} className="flex gap-4">
                <Skeleton className="size-23 rounded-[min(var(--card-radius),18px)]" />
                <div className="grid flex-1 content-start gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : cart.lines.length === 0 ? (
          <div className="grid flex-1 content-center px-5 sm:px-6.5">
            <RemovedNotice />
            <EmptyCart onNavigate={closeCart} />
          </div>
        ) : (
          <>
            <div className="shrink-0 px-5 pb-1.5 empty:hidden sm:px-6.5">
              <FreeShippingMeter subtotalCents={cart.subtotalCents} settings={shipping} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-3 sm:px-6.5">
              <CartLines lines={cart.lines} size="sm" onNavigate={closeCart} />
              <ShippingNudge shipping={shipping} onNavigate={closeCart} />
            </div>
            {/* Lines that scroll fade out under the sums */}
            <div className="relative shrink-0 px-5 pb-6 pt-4 shadow-[0_-10px_12px_var(--card)] sm:px-6.5">
              <CartSummary cart={cart} shipping={shipping} guestCheckout={guestCheckout} onNavigate={closeCart} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
