import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCategories, getProducts } from "@/lib/data/catalog";
import { siteUrl } from "@/lib/site";

const pages = ["/", "/products", "/about", "/contact", "/shipping-returns", "/privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Read when it's asked for: built without the site's address, it would stay empty
  await connection();
  if (!siteUrl) return [];

  const [categories, products] = await Promise.all([getCategories(), allProducts()]);
  return [
    ...pages,
    ...categories.map(({ id }) => `/products?category=${id}`),
    ...products.map(({ id }) => `/products/${id}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}

async function allProducts() {
  const products = [];
  for (let page = 1, last = 1; page <= last; page++) {
    // 50 is the most the API gives at once
    const { items, totalPages } = await getProducts({ page, pageSize: 50 });
    products.push(...items);
    last = totalPages;
  }
  return products;
}
