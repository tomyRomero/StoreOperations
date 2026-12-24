import type { Product } from "@/lib/api/types";
import { savingOf } from "@/lib/money";

// The biggest saving first
export function bySaving(a: Product, b: Product) {
  return savingOf(b) - savingOf(a);
}

// The products that stand on a stage in the home page's hero: the deals, then the newest, each once, three at most
export function stageProducts(deals: Product[], newest: Product[]): Product[] {
  return [...deals, ...newest].filter((product, i, all) => all.findIndex((p) => p.id === product.id) === i).slice(0, 3);
}
