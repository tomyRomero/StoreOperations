"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Button } from "../ui/button";
import { api } from "@/lib/api/browser";
import { fieldErrors, problemMessage, type ApiProblem } from "@/lib/api/problems";
import { newPassword } from "@/lib/validation/password";
import { FormAlert } from "./FormAlert";
import { FormHeading } from "./FormHeading";
import { PasswordChecklist, PasswordInput, PasswordsMatch } from "./PasswordInput";

const FormSchema = z
  .object({
    newPassword: newPassword,
    confirmNewPassword: z.string().min(1, "Type the new password again"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: "The two passwords don't match",
  });

// Sets a new password from the emailed link, which carries the account and a one-time token
export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const userId = Number.parseInt(searchParams.get("user") ?? "", 10);
  const token = searchParams.get("token") ?? "";
  const [refusal, setRefusal] = useState<{ message: string; deadLink: boolean } | null>(null);
  const [done, setDone] = useState(false);

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: { newPassword: "", confirmNewPassword: "" },
  });
  const typed = useWatch({ control: form.control, name: "newPassword" });
  const again = useWatch({ control: form.control, name: "confirmNewPassword" });

  const onSubmit = async (values: z.infer<typeof FormSchema>) => {
    setRefusal(null);
    const { error, response } = await api.POST("/api/auth/reset-password", { body: { userId, token, newPassword: values.newPassword } });

    if (!response.ok) {
      const { newPassword: message } = fieldErrors(error);
      if (message) {
        form.setError("newPassword", { message }, { shouldFocus: true });
        return;
      }
      setRefusal({ message: problemMessage(error), deadLink: (error as ApiProblem | undefined)?.code === "INVALID_RESET_LINK" });
      return;
    }
    setDone(true);
  };

  if (!userId || !token) {
    return (
      <FormHeading title="This link is incomplete">
        Copy the whole link from the email, or{" "}
        <Link href="/forgot-password" className="font-medium text-foreground underline underline-offset-3">
          ask for a new one
        </Link>
        .
      </FormHeading>
    );
  }

  if (done) {
    return (
      <div role="status" className="grid justify-items-start gap-6">
        <FormHeading title="Password changed">You&apos;ve been signed out everywhere. Sign in with your new password.</FormHeading>
        <Button asChild size="pill">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <FormHeading title="Choose a new password">Pick one you don&apos;t use anywhere else. Setting it signs you out everywhere.</FormHeading>
      {refusal && (
        <FormAlert>
          {refusal.message}
          {refusal.deadLink && (
            <>
              {" "}
              <Link href="/forgot-password" className="underline underline-offset-3">
                Send me a new link
              </Link>
            </>
          )}
        </FormAlert>
      )}
      <Form {...form}>
        <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5.5" noValidate>
          <FormField
            control={form.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
                <PasswordChecklist value={typed} />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmNewPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password, again</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
                <PasswordsMatch value={typed} again={again} />
              </FormItem>
            )}
          />
          <Button type="submit" size="pill" className="mt-1 w-full" loading={form.formState.isSubmitting}>
            Set new password
          </Button>
        </form>
      </Form>
    </div>
  );
}
