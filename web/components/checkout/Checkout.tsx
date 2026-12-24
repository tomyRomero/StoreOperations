"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { useCart } from "../cart/CartProvider";
import { useStoreBrand } from "../StoreBrandProvider";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Message } from "../shared/Message";
import { CheckoutForm } from "./CheckoutForm";
import { CheckoutFrame } from "./CheckoutFrame";
import { PaymentStep } from "./CheckoutSteps";
import { api } from "@/lib/api/browser";
import { problemMessage, type ApiProblem } from "@/lib/api/problems";
import type { Address, Checkout as Quote } from "@/lib/api/types";
import type { ShippingSettings } from "@/lib/cart";
import { addressOneLine } from "@/lib/format";
import { inTurn, readGuestCart } from "@/lib/guest-cart";
import type { GuestDetails } from "@/lib/guest-checkout";
import { quoteChange } from "@/lib/quote";
import { stripeAppearance } from "@/lib/stripe-appearance";
import { useTheme } from "@/lib/use-theme";

// Loaded once, outside render, so Stripe.js isn't fetched again on every render. Without a publishable
// key the store can't take payments, and the page says so instead of failing inside Stripe. In test mode
// Stripe's developer assistant would float over the page, on a phone right over the Pay button.
const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey, { developerTools: { assistant: { enabled: false } } }) : null;

// Test keys take no real money; the payment step then says which card to use
const testMode = publishableKey?.startsWith("pk_test_") ?? false;

type Buyer =
  // A customer, paying to one of their saved addresses
  | { address: Address; guest?: never }
  // A guest, with what they entered in the first step, or the demo's made-up shopper. The bag is the one in this browser.
  | { guest: GuestDetails; address?: never };

// After every change to the bag that's still being saved
const requestQuote = ({ address, guest }: Buyer) =>
  inTurn(() =>
    address
      ? api.POST("/api/checkout", { body: { addressId: address.id } })
      : api.POST("/api/checkout/guest", { body: { ...guest, items: readGuestCart() } }),
  );

// Asks the API for a quote (it prices the bag, ships to the address and has Stripe Tax add the tax),
// then shows Stripe's Payment Element for it. Nothing about the amount comes from this page.
export function Checkout({ shipping, address, guest }: Buyer & { shipping: ShippingSettings }) {
  const { isDemo } = useStoreBrand();
  const { theme } = useTheme();
  // Read from the page, so only when the mode changes. The server knows neither.
  const appearance = useMemo(() => (theme ? stripeAppearance(theme) : undefined), [theme]);
  const { cart, loadFailed } = useCart();
  // A guest who just signed in has a bag that is still being added to their account's
  const bagSettled = cart !== null || loadFailed;
  const [quote, setQuote] = useState<Quote | null>(null);
  // The API's refusal, or no answer at all
  const [problem, setProblem] = useState<{ error: unknown } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(1);

  // React runs effects twice in development. One quote per attempt with an address or set of details is
  // enough, so the second run is skipped.
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    const key = `${attempt}:${address ? `address:${address.id}` : JSON.stringify(guest)}`;
    // Without Stripe in this browser nothing could be paid, so no quote is asked for
    if (!stripePromise || !bagSettled || startedFor.current === key) return;
    startedFor.current = key;

    const start = async (retry: boolean): Promise<void> => {
      setQuote(null);
      setProblem(null);
      const { data, error } = await requestQuote(address ? { address } : { guest });
      if (data) {
        setQuote(data);
        return;
      }
      // Another tab started checkout at the same moment. Its quote stands; asking again picks it up.
      if (retry && (error as ApiProblem | undefined)?.code === "CHECKOUT_CHANGED") return start(false);
      setProblem({ error });
    };

    void start(true);
  }, [address, guest, attempt, bagSettled]);

  // Asked again right before paying: a price, or the bag in another tab, may have changed since. Says
  // whether the shopper is looking at exactly what they'd pay.
  const recheck = async (): Promise<boolean> => {
    const { data, error } = await requestQuote(address ? { address } : { guest });
    const change = data && quote ? quoteChange(quote, data) : problemMessage(error);
    if (data) setQuote(data);
    setNotice(change);
    return change === null;
  };

  const changeHref = address ? `/address?address=${address.id}` : isDemo ? undefined : "/address";
  // An address is corrected in the step before, and a sold-out line in the bag; anything else may work the next time
  const code = (problem?.error as ApiProblem | undefined)?.code;
  const badAddress = code === "ADDRESS_NOT_TAXABLE" && changeHref;

  return (
    <CheckoutFrame shipping={shipping} quote={quote}>
      <PaymentStep
        goesTo={address ? [addressOneLine(address)] : [guest.email, addressOneLine(guest.address)]}
        changeHref={changeHref}
        note={isDemo && "The demo fills in this made-up shopper, so you don't need to type your own details."}
      >
        {!stripePromise ? (
          <Refusal title="Payments aren't set up yet" action={toBag}>
            This store hasn&apos;t connected its payment provider yet, so orders can&apos;t be paid for. Your bag is saved.
          </Refusal>
        ) : problem ? (
          <Refusal
            title={badAddress ? "Check the address" : "We couldn't start your payment"}
            action={
              badAddress ? (
                <Button asChild size="pill">
                  <Link href={badAddress}>Change the address</Link>
                </Button>
              ) : (
                <>
                  {code !== "CART_NOT_READY" && (
                    <Button size="pill" onClick={() => setAttempt(attempt + 1)}>
                      Try again
                    </Button>
                  )}
                  {toBag}
                </>
              )
            }
          >
            {problemMessage(problem.error)}
          </Refusal>
        ) : !quote ? (
          <PaymentSkeleton />
        ) : (
          <div className="grid gap-4">
            {testMode && (
              <p className="rounded-field bg-surface-3 px-4.5 py-3.5 text-[15px] text-ink-2">
                This store is in test mode, so no real money moves. Pay with card 4242 4242 4242 4242, any future date and any three-digit security code.
              </p>
            )}
            {/* A new quote can come with a new PaymentIntent, and Elements can't swap it after mounting. The
                appearance can change, so switching light and dark restyles the card form in place. */}
            <Elements key={quote.clientSecret} options={{ clientSecret: quote.clientSecret, appearance }} stripe={stripePromise}>
              <CheckoutForm addressId={address?.id} postalCode={(address ?? guest.address).postalCode} totalCents={quote.totalCents} notice={notice} recheck={recheck} />
            </Elements>
          </div>
        )}
      </PaymentStep>
    </CheckoutFrame>
  );
}

const toBag = (
  <Button asChild variant="glass" size="pill">
    <Link href="/cart">Back to bag</Link>
  </Button>
);

// Why there is nothing to pay with, in the payment step's place
function Refusal(message: Pick<React.ComponentProps<typeof Message>, "title" | "action" | "children">) {
  return <Message {...message} role="alert" heading="h3" className="justify-items-start gap-1.5 py-0 text-left lg:py-0 [&>h3]:text-lg [&>h3]:tracking-normal" />;
}

// As tall as Stripe's card form and its button
export function PaymentSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-busy="true" aria-label="Preparing your payment">
      <Skeleton className="mt-6 h-13 rounded-field" />
      <div className="mt-6 grid grid-cols-2 gap-4">
        <Skeleton className="h-13 rounded-field" />
        <Skeleton className="h-13 rounded-field" />
      </div>
      <Skeleton className="mt-2 h-13 rounded-button" />
    </div>
  );
}
