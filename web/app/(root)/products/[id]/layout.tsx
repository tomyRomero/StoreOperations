import { getProduct } from "@/lib/data/catalog";
import { requireOnLoad } from "@/lib/missing-page";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export default async function ProductLayout({ params, children }: Props) {
  const id = idIn((await params).id);
  await requireOnLoad(async () => id && getProduct(id));
  return children;
}
