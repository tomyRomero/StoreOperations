"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { Check } from "lucide-react";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { useToast } from "../ui/use-toast";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { api } from "@/lib/api/browser";
import { fieldErrors, problemMessage } from "@/lib/api/problems";
import { safeReturnPath } from "@/lib/sign-in-path";
import { newPassword } from "@/lib/validation/password";
import { FormAlert } from "./FormAlert";
import { PasswordChecklist, PasswordInput } from "./PasswordInput";
import { email } from "@/lib/validation/email";

const FormSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(32, "Use at most 32 characters")
    .regex(/^[A-Za-z0-9._-]+$/, "Use only letters, numbers, dots, dashes and underscores"),
  email,
  password: newPassword,
  subscribeToNewsletter: z.boolean(),
});

export function SignUpForm({ storeName }: { storeName: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { many } = useStoreBrand();
  const [refusal, setRefusal] = useState<string | null>(null);
  const callbackUrl = searchParams.get("callbackUrl");

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    // A guest saving their order arrives with its email filled in
    defaultValues: { username: "", email: searchParams.get("email") ?? "", password: "", subscribeToNewsletter: false },
  });
  const [typed, username, email] = useWatch({ control: form.control, name: ["password", "username", "email"] });

  // Creating the account also signs in, so the new customer goes straight back to where they were
  const onSubmit = async (values: z.infer<typeof FormSchema>) => {
    setRefusal(null);
    const { error, response } = await api.POST("/api/auth/register", { body: values });

    if (!response.ok) {
      const errors = Object.entries(fieldErrors(error)).filter(([field]) => field === "username" || field === "email" || field === "password");
      errors.forEach(([field, message], index) => form.setError(field as keyof typeof values, { message }, { shouldFocus: index === 0 }));
      if (errors.length === 0) setRefusal(problemMessage(error));
      return;
    }

    toast({ variant: "success", title: `Welcome to ${storeName}`, description: "Your account is ready." });
    router.replace(safeReturnPath(callbackUrl));
    router.refresh();
  };

  return (
    <div className="grid gap-6">
      {refusal && <FormAlert>{refusal}</FormAlert>}
      <Form {...form}>
        <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5.5" noValidate>
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input autoComplete="username" {...field} />
                </FormControl>
                <FormMessage />
                <FormDescription>Letters, numbers, dots, dashes and underscores.</FormDescription>
              </FormItem>
            )}
          />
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
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" {...field} />
                </FormControl>
                <FormMessage />
                <PasswordChecklist value={typed} personal={[username, email]} />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="subscribeToNewsletter"
            render={({ field }) => (
              <FormItem className="flex items-start gap-3">
                <span className="relative mt-0.5 inline-flex shrink-0">
                  <FormControl>
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={(event) => field.onChange(event.target.checked)}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      className="peer size-5 cursor-pointer appearance-none rounded-md border border-input bg-card checked:border-primary checked:bg-primary forced-colors:appearance-auto"
                    />
                  </FormControl>
                  <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute inset-0 m-auto size-3.5 text-primary-foreground opacity-0 peer-checked:opacity-100 forced-colors:hidden" />
                </span>
                <div className="grid gap-0.5">
                  <FormLabel className="cursor-pointer text-[15px] font-normal">Email me about new {many} and sales</FormLabel>
                  <FormDescription className="text-[15px]">About once a month. Unsubscribe in one click.</FormDescription>
                </div>
              </FormItem>
            )}
          />
          <Button type="submit" size="pill" className="mt-1 w-full" loading={form.formState.isSubmitting}>
            Create account
          </Button>
        </form>
      </Form>
      <p className="text-[15px] text-muted-foreground">
        Already have one?{" "}
        <Link href={callbackUrl ? `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/sign-in"} className="py-1 font-medium text-foreground underline underline-offset-3">
          Sign in
        </Link>
      </p>
    </div>
  );
}
