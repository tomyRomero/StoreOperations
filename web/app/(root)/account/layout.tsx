import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/AccountNav";
import { optional } from "@/lib/api/answers";
import type { CurrentUser } from "@/lib/api/types";
import { getAddresses, getOrders } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getStoreSettings();
  return { title: { default: "Your account", template: `%s · Your account · ${settings.storeName}` } };
}

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");

  // The menu scrolls with the page. Account pages are short, so a menu that sticks and then lets go only reads
  // as the page jumping.
  return (
    <div className="container grid grid-cols-1 gap-7 pt-3 lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-11 lg:pt-13">
      <Suspense fallback={<AccountNav username={user.username} email={user.email} orderCount={null} addressCount={null} />}>
        <CountedNav user={user} />
      </Suspense>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// The page doesn't wait for the counts in its menu
async function CountedNav({ user }: { user: CurrentUser }) {
  const [orders, addresses] = await Promise.all([optional(getOrders(1, 1), null), optional(getAddresses(), null)]);
  return <AccountNav username={user.username} email={user.email} orderCount={orders?.totalCount ?? null} addressCount={addresses?.length ?? null} />;
}
