import { getAdminOrder } from "@/lib/data/admin-orders";
import { requireOnLoad } from "@/lib/missing-page";

type Props = { params: Promise<{ orderNumber: string }>; children: React.ReactNode };

export default async function OrderLayout({ params, children }: Props) {
  const { orderNumber } = await params;
  await requireOnLoad(() => getAdminOrder(orderNumber));
  return children;
}
