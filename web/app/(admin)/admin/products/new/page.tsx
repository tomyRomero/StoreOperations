import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/products/ProductForm";
import { getAdminCategories } from "@/lib/data/admin-catalog";
import { getAdminSettings } from "@/lib/data/admin-store";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProductPage() {
  const [categories, settings] = await Promise.all([getAdminCategories(), getAdminSettings()]);

  return <ProductForm product={null} categories={categories} lowStockThreshold={settings.lowStockThreshold} />;
}
