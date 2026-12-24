import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthPhoto } from "@/components/auth/AuthPhoto";
import { StoreLogo } from "@/components/brand/StoreLogo";
import { DemoAccounts } from "@/components/demo/DemoAccounts";
import { SkipLink } from "@/components/layout/SkipLink";
import { optional } from "@/lib/api/answers";
import { getStoreSettings } from "@/lib/data/catalog";
import { getPageTheme } from "@/lib/data/preview";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

// What brings people here is the store's own links, and many of them carry the way back in their address
export const metadata: Metadata = { robots: { index: false } };

// One column under the store's name, beside the store's photo when it has one. Someone already signed in goes
// back to the store.
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [user, { storefront, demo }, theme] = await Promise.all([optional(getCurrentUser(), null), getStoreSettings(), getPageTheme()]);
  if (user) {
    redirect("/");
  }

  const light = storefront.heroTallImageUrl ?? storefront.heroImageUrl;
  const dark = storefront.heroTallImageDarkUrl ?? storefront.heroImageDarkUrl;
  const photo = light ?? dark;

  return (
    <div className={cn("min-h-dvh", photo && "lg:grid lg:grid-cols-[minmax(29rem,38fr)_minmax(0,62fr)]")}>
      <SkipLink />
      <div className="flex min-h-dvh flex-col">
        <header className="container flex h-18 items-center">
          <Link href="/" className="inline-flex rounded-lg">
            <StoreLogo />
            <span className="sr-only">, back to the store</span>
          </Link>
        </header>
        <main id="main" tabIndex={-1} className="container flex flex-1 justify-center pb-14 pt-8 outline-none lg:items-center lg:pb-18">
          <div className="w-full max-w-105">{demo ? <DemoAccounts /> : children}</div>
        </main>
      </div>
      {photo && (
        <AuthPhoto light={light ?? photo} dark={dark ?? photo} theme={theme} />
      )}
    </div>
  );
}
