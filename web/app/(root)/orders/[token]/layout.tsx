import { getGuestOrder } from "@/lib/data/guest-orders";
import { requireOnLoad } from "@/lib/missing-page";

type Props = { params: Promise<{ token: string }>; children: React.ReactNode };

export default async function GuestOrderLayout({ params, children }: Props) {
  const { token } = await params;
  await requireOnLoad(() => getGuestOrder(token));
  return children;
}
