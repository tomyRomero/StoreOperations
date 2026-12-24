import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { isDemo } from "@/lib/api/config";
import { siteUrl } from "@/lib/site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Read when it's asked for: built once, it would keep the address of the machine that built it
  await connection();
  if (isDemo) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: {
      userAgent: "*",
      // Product pictures are served by the API
      allow: ["/", "/api/images/"],
      disallow: ["/api/", "/admin", "/account", "/cart", "/address", "/checkout", "/ordersuccess"],
    },
    sitemap: siteUrl && new URL("/sitemap.xml", siteUrl).href,
  };
}
