import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsoleBar } from "@/components/admin/ConsoleBar";
import { ConsoleSidebar } from "@/components/admin/ConsoleSidebar";
import { ConsoleTopbar } from "@/components/admin/ConsoleTopbar";
import { DemoBar } from "@/components/demo/DemoBar";
import { SkipLink } from "@/components/layout/SkipLink";
import { optional } from "@/lib/api/answers";
import { countAllOrders } from "@/lib/data/admin-orders";
import { getStoreSettings } from "@/lib/data/catalog";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "StoreOps", template: "%s · StoreOps" },
  robots: { index: false },
};

// Test keys take no real money; without a key checkout can't take payments at all
const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const payments = !publishableKey ? "off" : publishableKey.startsWith("pk_test_") ? "test" : "live";

// The data-console marker gives the console its own accent and compact controls (see globals.css). A page marked
// data-bleed has all the room beside the sidebar, up to its edges.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Fail closed: only a user the API confirms as admin gets in. The API also refuses every admin
  // request from anyone else, so this only spares them a broken page.
  const user = await getCurrentUser();
  if (!user?.isAdmin) redirect("/");

  const [orders, settings] = await Promise.all([optional(countAllOrders(), null), getStoreSettings()]);
  const toShip = orders?.pending ?? 0;

  return (
    <>
      <SkipLink />
      {settings.demo && <DemoBar />}
      <div
        data-console
        className="flex-1 grid-cols-[248px_minmax(0,1fr)] bg-background text-[15px]/[1.45] min-[821px]:grid max-[1180px]:grid-cols-[200px_minmax(0,1fr)] rail:grid-cols-[66px_minmax(0,1fr)] phone:pb-19"
      >
        <ConsoleSidebar storeName={settings.storeName} toShip={toShip} />
        <div className="min-w-0">
          <ConsoleTopbar payments={payments} />
          <main id="main" tabIndex={-1} className="max-w-[1240px] px-9 pb-15 pt-7 outline-none max-[1180px]:px-6 phone:px-4 phone:pb-7 phone:pt-5 has-data-bleed:max-w-none has-data-bleed:p-0!">
            {children}
          </main>
        </div>
        <ConsoleBar toShip={toShip} />
      </div>
    </>
  );
}
