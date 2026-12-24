"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import * as z from "@/lib/validation/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { useToast } from "../ui/use-toast";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import { safeReturnPath } from "@/lib/sign-in-path";
import { FormAlert } from "./FormAlert";
import { PasswordInput } from "./PasswordInput";
import { email } from "@/lib/validation/email";

const FormSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(128, "Use at most 128 characters"),
});

export function SignInForm({ storeName }: { storeName: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [refusal, setRefusal] = useState<string | null>(null);
  const callbackUrl = searchParams.get("callbackUrl");

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: { email: "", password: "" },
  });

  // The API sets its session cookie on this site (through the /api pass-through), then the page
  // re-renders as the signed-in user. A wrong email or password gets one message, so the form
  // doesn't tell anyone which accounts exist.
  const onSubmit = async (values: z.infer<typeof FormSchema>) => {
    setRefusal(null);
    const { error, response } = await api.POST("/api/auth/login", { body: values });

    if (!response.ok) {
      setRefusal(problemMessage(error));
      return;
    }

    toast({ variant: "success", title: "Welcome back" });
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
                <div className="flex items-baseline justify-between gap-3">
                  <FormLabel>Password</FormLabel>
                  <Link href="/forgot-password" className="-my-1 py-1 text-[15px] underline underline-offset-3">
                    Forgot password?
                  </Link>
                </div>
                <FormControl>
                  <PasswordInput autoComplete="current-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" size="pill" className="mt-1 w-full" loading={form.formState.isSubmitting}>
            Sign in
          </Button>
        </form>
      </Form>
      <div className="grid gap-2 text-[15px] text-muted-foreground">
        <p>
          New to {storeName}?{" "}
          <Link href={callbackUrl ? `/sign-up?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/sign-up"} className="py-1 font-medium text-foreground underline underline-offset-3">
            Create an account
          </Link>
        </p>
        {/* The bag merges into the account on signing in (CartProvider), so nothing in it is lost */}
        <p>
          Or{" "}
          <Link href="/products" className="py-1 font-medium text-foreground underline underline-offset-3">
            keep browsing
          </Link>
          , your bag stays put.
        </p>
      </div>
    </div>
  );
}
