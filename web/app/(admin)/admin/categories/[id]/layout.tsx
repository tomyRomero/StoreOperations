import { getAdminCategory } from "@/lib/data/admin-catalog";
import { requireOnLoad } from "@/lib/missing-page";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export default async function CategoryLayout({ params, children }: Props) {
  const id = idIn((await params).id);
  await requireOnLoad(async () => id && getAdminCategory(id));
  return children;
}
