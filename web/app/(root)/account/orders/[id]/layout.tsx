import { getOrder } from "@/lib/data/account";
import { requireOnLoad } from "@/lib/missing-page";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export default async function OrderLayout({ params, children }: Props) {
  const { id } = await params;
  await requireOnLoad(() => getOrder(id));
  return children;
}
