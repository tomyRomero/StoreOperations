"use client";

import { useSearchParams } from "next/navigation";
import { FormHeading } from "@/components/forms/FormHeading";
import { Button } from "@/components/ui/button";
import { safeReturnPath } from "@/lib/sign-in-path";
import { useDemoAccount } from "@/lib/use-demo-account";

// In place of signing in, signing up and the password forms: the demo's two accounts, one click each
export function DemoAccounts() {
  const admin = useDemoAccount("admin");
  const customer = useDemoAccount("customer");
  const returnTo = safeReturnPath(useSearchParams().get("callbackUrl"));
  const toConsole = returnTo.startsWith("/admin");

  return (
    <div className="grid gap-8">
      <FormHeading title="Look around the demo">There&apos;s nothing to sign up for here. Both of these open without a password.</FormHeading>
      <div className="grid gap-3">
        <Button size="pill" loading={admin.opening} onClick={() => admin.open(toConsole ? returnTo : "/admin")}>
          Open the console
        </Button>
        <Button size="pill" variant="glass" loading={customer.opening} onClick={() => customer.open(toConsole || returnTo === "/" ? "/account" : returnTo)}>
          Open a sample customer&apos;s account
        </Button>
      </div>
    </div>
  );
}
