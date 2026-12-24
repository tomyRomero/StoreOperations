"use client";

import React, { useRef, useState } from "react";
import { PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import type { StripeError, StripePaymentElementOptions } from "@stripe/stripe-js";
import { LockKeyhole } from "lucide-react";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

type Props = { addressId?: number; postalCode: string | null | undefined; totalCents: number; notice: string | null; recheck: () => Promise<boolean> };

// The declines Stripe's form explains itself, under the card (docs.stripe.com/payments/payment-element#errors).
// It says nothing about any other, such as a bank's do_not_honor, so the store does.
const shownByForm = new Set([
  "card_declined",
  "card_velocity_exceeded",
  "expired_card",
  "fraudulent",
  "generic_decline",
  "incorrect_cvc",
  "incorrect_number",
  "incorrect_zip",
  "insufficient_funds",
  "invalid_cvc",
  "invalid_expiry_month",
  "invalid_expiry_year",
  "live_mode_test_card",
  "lost_card",
  "processing_error",
  "stolen_card",
  "test_mode_live_card",
]);

// The demo's shoppers are made up, so its form knows their ZIP code and never asks for a visitor's own details:
// Link wants an email and a phone number, and the other two open the visitor's own wallet
const forDemo = (postalCode: string | null | undefined): StripePaymentElementOptions => ({
  layout: "tabs",
  wallets: { link: "never", applePay: "never", googlePay: "never" },
  defaultValues: { billingDetails: { address: { country: "US", postal_code: postalCode ?? undefined } } },
});

// Stripe's Payment Element for the quote's PaymentIntent. Card details go straight to Stripe and never
// touch this site or the API. After paying, Stripe sends the customer to the confirmation page, which leads back
// here with the same address if the payment failed.
export function CheckoutForm({ addressId, postalCode, totalCents, notice, recheck }: Props) {
  const { isDemo } = useStoreBrand();
  const stripe = useStripe();
  const elements = useElements();

  const [message, setMessage] = useState<string | null | undefined>(null);
  const [isLoading, setIsLoading] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // Says each fault once. One that Stripe's form shows is only brought into view: on a phone it's far above the button.
  const refuse = ({ type, code, decline_code }: StripeError, words: string | undefined) => {
    if (type !== "validation_error" && !shownByForm.has(decline_code ?? code ?? "")) setMessage(words);
    else if (form.current && form.current.getBoundingClientRect().top < 0) form.current.scrollIntoView();
    setIsLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Stripe.js hasn't loaded yet; the button stays disabled until it has
    if (!stripe || !elements) return;

    setIsLoading(true);
    setMessage(null);

    // Checks the form first. A wallet such as Apple Pay only opens straight from the click.
    const { error: incomplete } = await elements.submit();
    if (incomplete) {
      refuse(incomplete, incomplete.message);
      return;
    }

    if (!(await recheck())) {
      await elements.fetchUpdates();
      setIsLoading(false);
      return;
    }

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/ordersuccess${addressId ? `?address=${addressId}` : ""}`,
      },
    });

    // Only reached when confirming failed straight away (a declined card, a missing field). Otherwise
    // Stripe has already sent the customer to return_url.
    refuse(error, error.type === "card_error" ? error.message : "An unexpected error occurred.");
  };

  return (
    <form ref={form} method="post" id="payment-form" onSubmit={handleSubmit} className="grid gap-4">
      <PaymentElement id="payment-element" options={isDemo ? forDemo(postalCode) : { layout: "tabs" }} />

      {(message || notice) && (
        <p id="payment-message" role="alert" className="text-[15px] font-medium text-destructive">
          {message || notice}
        </p>
      )}

      <Button type="submit" size="pill" loading={isLoading} disabled={!stripe || !elements} className="mt-2">
        <LockKeyhole aria-hidden />
        Pay {formatMoney(totalCents)}
      </Button>
      <p className="text-[15px] text-muted-foreground">Your card goes straight to Stripe. The store never sees it.</p>
    </form>
  );
}
