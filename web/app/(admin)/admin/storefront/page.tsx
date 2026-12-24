import type { Metadata } from "next";
import { StorefrontEditor } from "@/components/admin/storefront/StorefrontEditor";
import { getAdminStorefront } from "@/lib/data/admin-store";
import { getProducts } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Theme and brand" };

export default async function StorefrontPage() {
  const [storefront, { items }] = await Promise.all([getAdminStorefront(), getProducts({ sort: "newest", pageSize: 1 })]);

  // A new version (after publishing or a conflict) starts the form again from it
  return <StorefrontEditor key={storefront.rowVersion} storefront={storefront} productId={items[0]?.id ?? null} />;
}
