import type { Metadata } from "next";
import { OrderResult } from "@/components/checkout/OrderResult";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Order confirmation" };

// Where Stripe sends the customer or guest after paying, with the PaymentIntent's id in the address. The
// API only answers for the browser that paid: the customer's session, or the guest's checkout cookie.
const page = async (props: { searchParams: Promise<{ payment_intent?: string; address?: string }> }) => {
  const searchParams = await props.searchParams;
  const paymentIntentId = searchParams.payment_intent ?? "";
  const settings = await getStoreSettings();

  // A screen tall from the start, because the order appears in it a moment after the page
  return (
    <div className="container min-h-dvh pt-5">
      <OrderResult paymentIntentId={paymentIntentId} addressId={Number(searchParams.address)} timeZone={settings.timeZoneId} isDemo={!!settings.demo} />
    </div>
  );
};

export default page;
