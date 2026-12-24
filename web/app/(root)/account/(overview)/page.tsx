import Link from "next/link";
import { LatestOrder } from "@/components/account/LatestOrder";
import { NoOrders } from "@/components/account/NoOrders";
import { OrderCard } from "@/components/account/OrderCard";
import { optional } from "@/lib/api/answers";
import { getAddresses, getOrder, getOrders } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";
import { addressLines, personName } from "@/lib/format";
import { requireUser } from "@/lib/session";

const heading = "text-2xl font-semibold tracking-[-0.03em]";
const link = "py-1 text-[15px] font-medium underline underline-offset-3";

// The newest order in full, the few before it, and where the next one goes
export default async function AccountOverviewPage() {
  const user = await requireUser("/account");
  const [orders, addresses, settings] = await Promise.all([getOrders(1, 4), optional(getAddresses(), null), getStoreSettings()]);
  const [newest, ...earlier] = orders.items;
  const latest = newest ? await getOrder(newest.orderNumber) : null;
  const address = addresses?.find((a) => a.isDefault) ?? addresses?.[0];

  return (
    <div className="grid gap-9 lg:gap-11">
      <div className="grid gap-6 lg:gap-7">
        <h1 className="text-h1 [overflow-wrap:anywhere]">Hi, {personName(user.username)}</h1>
        {latest ? <LatestOrder order={latest} timeZone={settings.timeZoneId} /> : <NoOrders />}
      </div>

      {earlier.length > 0 && (
        <section aria-labelledby="earlier-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="earlier-heading" className={heading}>
              Earlier orders
            </h2>
            {orders.totalCount > orders.items.length && (
              <Link href="/account/orders" className={link}>
                All {orders.totalCount} orders
              </Link>
            )}
          </div>
          <ul>
            {earlier.map((order) => (
              <li key={order.orderNumber}>
                <OrderCard order={order} timeZone={settings.timeZoneId} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {addresses && (
        <section aria-labelledby="address-heading" className="grid justify-items-start gap-2">
          <h2 id="address-heading" className={heading}>
            Your orders go to
          </h2>
          {address ? (
            <address className="not-italic text-muted-foreground [overflow-wrap:anywhere]">
              {[address.recipientName, ...addressLines(address)].map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          ) : (
            <p className="text-muted-foreground">No address yet. Save one and checkout skips straight to payment.</p>
          )}
          <Link href="/account/addresses" className={link}>
            {address ? "Change" : "Add an address"}
            {address && <span className="sr-only"> your addresses</span>}
          </Link>
        </section>
      )}
    </div>
  );
}
