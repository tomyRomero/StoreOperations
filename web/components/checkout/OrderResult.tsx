"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useCart } from "../cart/CartProvider";
import { useCurrentUser } from "../CurrentUserProvider";
import { OrderContents, OrderHelp } from "../account/OrderContents";
import { OrderPanel } from "../account/OrderPanel";
import { Message } from "../shared/Message";
import { Button } from "../ui/button";
import { api } from "@/lib/api/browser";
import type { Order } from "@/lib/api/types";
import { outcomeOf, type Outcome } from "@/lib/payment-result";

// The API asks Stripe about the payment and places the order if the webhook hasn't yet. A payment still
// under way is "processing", so this asks again for a little while before saying it's still working on
// it. It asks again after a lost connection too.
const attempts = 20;
const delayMs = 1500;

// What the API said about the order: its number, and for a guest the private link to it
type Placed = { orderNumber: string; orderToken: string | null };

type Props = {
  paymentIntentId: string;
  // The saved address a customer paid with, to try again with
  addressId: number;
  timeZone: string;
  // The demo sends no email, so it doesn't promise one
  isDemo: boolean;
};

export function OrderResult({ paymentIntentId, addressId, timeZone, isDemo }: Props) {
  const user = useCurrentUser();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Goes up each time the customer asks to check again
  const [round, setRound] = useState(1);
  const [placed, setPlaced] = useState<Placed | null>(null);
  // What was bought and where it's going, and a guest's email. Without them the page still confirms.
  const [order, setOrder] = useState<{ details: Order; email: string | null } | null>(null);
  const { forgetBought } = useCart();

  useEffect(() => {
    let stopped = false;

    const check = async (attempt: number) => {
      const { data, response } = await api.GET("/api/checkout/result", { params: { query: { paymentIntentId } } });
      if (stopped) return;

      const next = outcomeOf(response.status, data?.result, attempt < attempts);
      if (next === null) {
        setTimeout(() => void check(attempt + 1), delayMs);
        return;
      }

      setOutcome(next);
      if (data?.result !== "paid" || !data.orderNumber) return;

      setPlaced({ orderNumber: data.orderNumber, orderToken: data.orderToken });
      // Without waiting for the order's details, which may not load
      void forgetBought(paymentIntentId, data.variantIds);
      const loaded = data.orderToken
        ? (await api.GET("/api/orders/{accessToken}", { params: { path: { accessToken: data.orderToken } } })).data
        : await api.GET("/api/account/orders/{orderNumber}", { params: { path: { orderNumber: data.orderNumber } } })
          .then(({ data: details }) => (details ? { order: details, email: null } : undefined));
      if (stopped) return;
      if (loaded) setOrder({ details: loaded.order, email: loaded.email });
    };

    void check(1);
    return () => {
      stopped = true;
    };
  }, [paymentIntentId, forgetBought, round]);

  if (outcome === null) {
    return (
      <Result title="Confirming your payment…" action={<LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />}>
        This only takes a moment.
      </Result>
    );
  }

  if (outcome === "paid" && placed) {
    return <Confirmation placed={placed} order={order?.details ?? null} email={user?.email ?? order?.email ?? null} timeZone={timeZone} isDemo={isDemo} />;
  }

  if (outcome === "processing") {
    return (
      <Result title="Your payment is processing" action={user ? <Next href="/account/orders">See your orders</Next> : <KeepShopping />}>
        {isDemo
          ? "Your order shows up in the console as soon as it's confirmed."
          : user
            ? "We'll email you as soon as your order is confirmed. It will also appear in your orders."
            : "We'll email you as soon as your order is confirmed, with a link to follow it."}
      </Result>
    );
  }

  if (outcome === "refunded") {
    return (
      <Result title="We couldn't complete your order" action={<Next href="/cart">Back to bag</Next>}>
        Something in your bag sold out or changed while you were paying, so your payment is being refunded in full. Refunds usually reach your card within 5 to 10
        business days.
      </Result>
    );
  }

  if (outcome === "failed") {
    return (
      <Result title="Your payment didn't go through" action={<Next href={addressId ? `/checkout?address=${addressId}` : "/checkout"}>Try again</Next>}>
        You haven&apos;t been charged. Try again, or use another payment method.
      </Result>
    );
  }

  if (outcome === "unknown") {
    const checkAgain = () => {
      setOutcome(null);
      setRound(round + 1);
    };
    return (
      <Result
        title="We can't check your payment right now"
        action={
          <Button size="pill" onClick={checkAgain}>
            Check again
          </Button>
        }
      >
        It may have gone through, so please don&apos;t pay again. If it did, {isDemo ? "your order is in the console." : "you'll get a confirmation email."}
      </Result>
    );
  }

  if (isDemo) {
    return (
      <Result title="We couldn't find that payment" action={<KeepShopping />}>
        The demo starts over every night, and its orders with it.
      </Result>
    );
  }

  return (
    <Result title="We couldn't find that payment" action={user ? <Next href="/account/orders">See your orders</Next> : <Next href="/orders/find">Find your order</Next>}>
      {user
        ? "If you were charged, your order will appear in your orders and you'll get a confirmation email."
        : "If you were charged, you'll get a confirmation email with a link to your order."}
    </Result>
  );
}

type ConfirmationProps = { placed: Placed; order: Order | null; email: string | null; timeZone: string; isDemo: boolean };

// Until the order's details are here, its panel shows an order that was just placed
const justPlaced: Pick<Order, "status" | "timeline" | "estimatedDeliveryDate"> = { status: "pending", timeline: [], estimatedDeliveryDate: null };

function Confirmation({ placed: { orderNumber, orderToken }, order, email, timeZone, isDemo }: ConfirmationProps) {
  return (
    <>
      <OrderPanel order={order ?? justPlaced} timeZone={timeZone} title="Thank you! Your order is confirmed.">
        <div role="status" className="mt-3.5 text-lg text-ink-2 [overflow-wrap:anywhere]">
          <p>Order #{orderNumber}</p>
          {isDemo ? <p>The demo sends no email. You can find the order in the console.</p> : email && <p>A confirmation is on its way to {email}</p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Next href={orderToken ? `/orders/${orderToken}` : `/account/orders/${orderNumber}`}>Track your order</Next>
          <KeepShopping />
        </div>
      </OrderPanel>
      {order && (
        <OrderContents order={order}>
          <OrderHelp className="justify-self-start" />
        </OrderContents>
      )}
    </>
  );
}

// What came of the payment when there is no order to show
function Result(message: Pick<React.ComponentProps<typeof Message>, "title" | "action" | "children">) {
  return (
    <div role="status">
      <Message {...message} heading="h1" />
    </div>
  );
}

function Next({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild size="pill">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

function KeepShopping() {
  return (
    <Button asChild size="pill" variant="glass">
      <Link href="/products">Keep shopping</Link>
    </Button>
  );
}
