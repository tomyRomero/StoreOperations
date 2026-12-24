import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderDetails } from "@/components/account/OrderDetails";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { getOrder } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/catalog";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: `Order #${(await props.params).id}` };
}

// Another customer's order number simply isn't found
export default async function OrderPage(props: Props) {
  const { id } = await props.params;
  const [order, settings] = await Promise.all([getOrder(id), getStoreSettings()]);
  if (!order) notFound();

  return (
    <div className="grid gap-3">
      <Breadcrumbs items={[{ label: "Your orders", href: "/account/orders" }]} />
      <OrderDetails order={order} timeZone={settings.timeZoneId} />
    </div>
  );
}
