import type { Metadata } from "next";
import Link from "next/link";
import { FindOrderForm } from "@/components/forms/FindOrderForm";
import { FormHeading } from "@/components/forms/FormHeading";
import { getStoreSettings } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/session";
import { signInPath } from "@/lib/sign-in-path";

export const metadata: Metadata = { title: "Find your order", alternates: { canonical: "/orders/find" } };

// For a guest without their confirmation email to hand, and for anyone tracking an order. A customer's
// orders are also in their account.
export default async function FindOrderPage() {
  const [user, { demo }] = await Promise.all([getCurrentUser(), getStoreSettings()]);

  return (
    <div className="mx-auto grid w-full max-w-115 gap-6 px-5 pt-8 lg:pt-13">
      {demo ? (
        <FormHeading title="Find your order">
          A store emails the link to an order from here. The demo sends no email, so look for the order in the console.
        </FormHeading>
      ) : (
        <FindOrderForm />
      )}
      <p className="text-[15px] text-muted-foreground">
        {user ? "Your orders are also in " : "Have an account? "}
        <Link href={user ? "/account/orders" : signInPath("/account/orders")} className="py-1 font-medium text-foreground underline underline-offset-3">
          {user ? "your account" : "Sign in to see your orders"}
        </Link>
        {user ? "." : ""}
      </p>
    </div>
  );
}
