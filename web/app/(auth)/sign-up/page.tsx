import type { Metadata } from "next";
import { FormHeading } from "@/components/forms/FormHeading";
import { SignUpForm } from "@/components/forms/SignUpForm";
import { getStoreSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  const settings = await getStoreSettings();

  return (
    <div className="grid gap-8">
      <FormHeading title="Create your account">Takes a minute. You can check out as soon as you&apos;re in.</FormHeading>
      <SignUpForm storeName={settings.storeName} />
    </div>
  );
}
