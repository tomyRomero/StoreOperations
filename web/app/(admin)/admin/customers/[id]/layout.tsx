import { getAdminCustomer } from "@/lib/data/admin-customers";
import { requireOnLoad } from "@/lib/missing-page";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export default async function CustomerLayout({ params, children }: Props) {
  const id = idIn((await params).id);
  await requireOnLoad(async () => id && getAdminCustomer(id));
  return children;
}
