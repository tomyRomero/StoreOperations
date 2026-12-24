"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { AddressFields, addressFieldsSchema } from "../forms/AddressFields";
import { Button } from "../ui/button";
import { CheckoutFrame } from "./CheckoutFrame";
import { DeliveryStep } from "./CheckoutSteps";
import type { ShippingSettings } from "@/lib/cart";
import { readGuestDetails, saveGuestDetails } from "@/lib/guest-checkout";
import { signInPath } from "@/lib/sign-in-path";
import { email } from "@/lib/validation/email";

const FormSchema = addressFieldsSchema.extend({
  email,
});

type Values = z.infer<typeof FormSchema>;

const empty: Values = { email: "", recipientName: "", line1: "", line2: "", city: "", state: "", postalCode: "" };

// Checkout's first step without an account: where the order's emails go and where it ships. Coming
// back to change something starts from what was entered.
export function GuestDetails({ shipping }: { shipping: ShippingSettings }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(FormSchema), defaultValues: empty });

  // Read after the first render: the server can't see this tab's storage
  useEffect(() => {
    const saved = readGuestDetails();
    if (!saved) return;
    const { address } = saved;
    form.reset({
      email: saved.email,
      recipientName: address.recipientName,
      line1: address.line1,
      line2: address.line2 ?? "",
      city: address.city,
      state: address.state ?? "",
      postalCode: address.postalCode ?? "",
    });
  }, [form]);

  const onSubmit = ({ email, ...address }: Values) => {
    setGoing(true);
    saveGuestDetails({ email, address: { ...address, line2: address.line2 || null, countryCode: "US" } });
    router.push("/checkout");
  };

  return (
    <CheckoutFrame shipping={shipping}>
      <DeliveryStep>
        <Form {...form}>
          <form method="post" onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="email" {...field} />
                  </FormControl>
                  <FormMessage />
                  <FormDescription>
                    Your confirmation and tracking go here. Have an account?{" "}
                    <Link href={signInPath("/address")} className="text-foreground underline underline-offset-3">
                      Sign in
                    </Link>
                  </FormDescription>
                </FormItem>
              )}
            />
            <AddressFields />
            <Button type="submit" size="pill" loading={going} className="mt-2">
              Continue to payment
            </Button>
          </form>
        </Form>
      </DeliveryStep>
    </CheckoutFrame>
  );
}
