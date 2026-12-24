"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { useCurrentUser } from "../CurrentUserProvider";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import { signInPath } from "@/lib/sign-in-path";

type Props = { accessToken: string; email: string; inAccount: boolean; orderNumber: string };

const section = "grid gap-3";
const title = "text-2xl font-semibold tracking-[-0.03em]";

// Beside a guest's order: an offer to keep it in an account, with the same email, so it joins their
// order history. Creating the account or signing in comes back here to save it.
export function SaveOrderCard({ accessToken, email, inAccount, orderNumber }: Props) {
  const user = useCurrentUser();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const here = `/orders/${accessToken}`;

  if (inAccount) {
    return (
      <section aria-labelledby="account-heading" className={section}>
        <h2 id="account-heading" className={title}>
          Saved to an account
        </h2>
        <p className="text-muted-foreground [overflow-wrap:anywhere]">This order is in the account for {email}, with its other orders.</p>
        <Link href={`/account/orders/${orderNumber}`} className="justify-self-start py-1 underline underline-offset-4">
          See it in your account
        </Link>
      </section>
    );
  }

  const save = async () => {
    setSaving(true);
    setProblem(null);
    const { data, error } = await api.POST("/api/orders/{accessToken}/save", { params: { path: { accessToken } } });
    if (data) {
      router.push(`/account/orders/${data.orderNumber}`);
      return;
    }
    setSaving(false);
    setProblem(problemMessage(error));
  };

  const sameEmail = user?.email.toLowerCase() === email.toLowerCase();

  return (
    <section aria-labelledby="account-heading" className={section}>
      <h2 id="account-heading" className={title}>
        Keep this order in an account
      </h2>
      {!user ? (
        <>
          <p className="text-muted-foreground [overflow-wrap:anywhere]">
            Create an account with {email} to see all your orders in one place and check out faster next time.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button asChild size="lg" className="font-medium">
              <Link href={`/sign-up?email=${encodeURIComponent(email)}&callbackUrl=${encodeURIComponent(here)}`}>Create an account</Link>
            </Button>
            <Button asChild size="lg" variant="glass" className="font-medium">
              <Link href={signInPath(here)}>Sign in</Link>
            </Button>
          </div>
        </>
      ) : sameEmail ? (
        <>
          <p className="text-muted-foreground [overflow-wrap:anywhere]">Add it to your account, with your other orders.</p>
          <Button size="lg" className="justify-self-start font-medium" loading={saving} onClick={save}>
            Save to my account
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground [overflow-wrap:anywhere]">
          You&apos;re signed in as {user.email}, but this order was placed with {email}. Only the account for {email} can keep it.
        </p>
      )}
      {problem && (
        <p role="alert" className="text-[15px] font-medium text-destructive">
          {problem}
        </p>
      )}
    </section>
  );
}
