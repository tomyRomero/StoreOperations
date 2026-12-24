"use client";

import { useState } from "react";
import Link from "next/link";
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
});

// Asks for a reset link. The API answers the same whether or not the email has an account, so this
// says "if an account uses it" rather than confirming anything.
export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: z.infer<typeof FormSchema>) => {
    setRefusal(null);
    const { error, response } = await api.POST("/api/auth/forgot-password", { body: values });
    if (!response.ok) {
      setRefusal(problemMessage(error));
      return;
    }
    setSentTo(values.email);
  };

  if (sentTo) {
    return (
      <LinkSent again="send it again" onAgain={() => setSentTo(null)}>
        If an account uses <span className="font-medium text-foreground">{sentTo}</span>, a reset link is on its way. It works once and expires in an
        hour.
      </LinkSent>
    );
  }

  return (
    <div className="grid gap-6">
      <FormHeading title="Forgot your password?">Enter the email on your account and we&apos;ll send a link to choose a new one.</FormHeading>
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
          <Button type="submit" size="pill" className="mt-1 w-full" loading={form.formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      </Form>
      <Link href="/sign-in" className="justify-self-start py-1 text-[15px] font-medium underline underline-offset-3">
        Back to sign in
      </Link>
    </div>
  );
}
