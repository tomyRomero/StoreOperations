import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/products/ProductForm";
import { getAdminCategories, getAdminProduct } from "@/lib/data/admin-catalog";
import { getAdminSettings } from "@/lib/data/admin-store";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }> };

async function productFor(props: Props) {
  const id = idIn((await props.params).id);
  return id ? getAdminProduct(id) : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const product = await productFor(props);
  return { title: product?.name ?? "Product" };
}

export default async function AdminProductPage(props: Props) {
  const [product, categories, settings] = await Promise.all([productFor(props), getAdminCategories(), getAdminSettings()]);
  if (!product) notFound();

  // An order takes stock from a variant and leaves the product as it was, so the variants' versions count too
  const version = [product, ...product.variants].map((part) => part.rowVersion).join();

  // A new version of the product (after a save or a conflict) starts the form again from it
  return <ProductForm key={version} product={product} categories={categories} lowStockThreshold={settings.lowStockThreshold} />;
}
