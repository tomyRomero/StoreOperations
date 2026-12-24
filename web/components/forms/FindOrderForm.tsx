"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import { FormAlert } from "./FormAlert";
import { FormHeading } from "./FormHeading";
import { LinkSent } from "./LinkSent";
import { email } from "@/lib/validation/email";

const FormSchema = z.object({
  email,
  orderNumber: z.string().trim().min(1, "Enter the order number").max(20, "Use at most 20 characters"),
});

type Values = z.infer<typeof FormSchema>;

// Asks for the link to an order. The API emails it only to the address the order was placed with, and
// answers the same either way, so this says "if" rather than confirming anything.
export function FindOrderForm() {
  const [sent, setSent] = useState<Values | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(FormSchema),
    defaultValues: { email: "", orderNumber: "" },
  });

  const onSubmit = async (values: Values) => {
    setRefusal(null);
    const { error, response } = await api.POST("/api/orders/find", { body: values });
    if (!response.ok) {
      setRefusal(problemMessage(error));
      return;
    }
    setSent(values);
  };

  if (sent) {
    return (
      <LinkSent again="try again" onAgain={() => setSent(null)}>
        If order <span className="font-medium text-foreground">{sent.orderNumber.replace(/^#/, "")}</span> was placed with{" "}
        <span className="font-medium text-foreground">{sent.email}</span>, a link to it is on its way.
      </LinkSent>
    );
  }

  return (
    <div className="grid gap-6">
      <FormHeading title="Find your order">
        Enter the email you checked out with and the order number from your confirmation. We&apos;ll email you a link to the order.
      </FormHeading>
      {refusal && <FormAlert>{refusal}</FormAlert>}
      <Form {...form}>
        <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5.5" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" placeholder="you@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="orderNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Order number</FormLabel>
                <FormControl>
                  <Input autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="7K3M9Q2A" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="pill" className="mt-1 w-full" loading={form.formState.isSubmitting}>
            Email me the link
          </Button>
        </form>
      </Form>
    </div>
  );
}
