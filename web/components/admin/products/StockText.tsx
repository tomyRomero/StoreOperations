import type { AdminProductSummary } from "@/lib/api/types";
import { stockOf } from "@/lib/stock";
import { cn } from "@/lib/utils";

const tones = { sold_out: "text-destructive", low: "text-warning", in_stock: "" };

// What's left of a product, in words and in color
export function StockText({ product }: { product: AdminProductSummary }) {
  const { level, text, detail } = stockOf(product);
  return (
    <span className={cn("block whitespace-nowrap font-medium tabular-nums", tones[level])}>
      {text}
      {level === "in_stock" && <span className="hidden phone:inline"> in stock</span>}
      {detail && <small className="block text-sm font-normal">{detail}</small>}
    </span>
  );
}
