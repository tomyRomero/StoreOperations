import type { Metadata } from "next";
import { FormHeading } from "@/components/forms/FormHeading";
import { SignInForm } from "@/components/forms/SignInForm";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  const settings = await getStoreSettings();

  return (
    <div className="grid gap-8">
      <FormHeading title="Welcome back">Sign in to check out faster and track your orders.</FormHeading>
      <SignInForm storeName={settings.storeName} />
    </div>
  );
}
