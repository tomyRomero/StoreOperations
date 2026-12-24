"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Checkout, PaymentSkeleton } from "./Checkout";
import { CheckoutFrame } from "./CheckoutFrame";
import { PaymentStep } from "./CheckoutSteps";
import type { ShippingSettings } from "@/lib/cart";
import { useGuestDetails } from "@/lib/guest-checkout";

// The payment step for a guest. Their details from the first step are in this tab; without them, it's
// back to that step.
export function GuestCheckout({ shipping }: { shipping: ShippingSettings }) {
  const router = useRouter();
  const details = useGuestDetails();

  useEffect(() => {
    if (details === null) router.replace("/address");
  }, [details, router]);

  if (details) return <Checkout guest={details} shipping={shipping} />;
  return (
    <CheckoutFrame shipping={shipping}>
      <PaymentStep changeHref="/address">
        <PaymentSkeleton />
      </PaymentStep>
    </CheckoutFrame>
  );
}
