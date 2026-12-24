import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel } from "@/components/admin/Panel";
import { StockText } from "@/components/admin/products/StockText";
import { Thumb } from "@/components/admin/Thumb";
import type { AdminProductSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type Props = {
  toShip: number;
  // How long the oldest of them has waited: "The oldest is from yesterday"
  waiting: string;
  // Products with a variant at or under the limit in Store settings
  toRestock: number;
  // "3 running low, 1 sold out"
  stock: string;
  // The ones with the least left
  lowest: AdminProductSummary[];
};

// The day's jobs, each leading to the list it counts
export function Today({ toShip, waiting, toRestock, stock, lowest }: Props) {
  return (
    <Panel title="Today" className="max-[1000px]:-order-1">
      <Job href="/admin/orders?status=pending" count={toShip} title="Orders to ship" text={waiting} />
      <Job href="/admin/products?stock=restock&sort=stock" count={toRestock} title="To restock" text={stock} low />
      {lowest.length > 0 && (
        <ul className="border-t pb-2 pt-1.5">
          {lowest.map((product) => (
            <li key={product.id}>
              <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3 px-5 py-1.25 transition-colors hover:bg-muted/60 phone:px-4">
                <Thumb photo={product} size={36} />
                <span className="min-w-0 flex-1 truncate">{product.name}</span>
                <span className="text-right text-[14.5px] [&_small]:hidden">
                  <StockText product={product} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Job({ href, count, title, text, low = false }: { href: string; count: number; title: string; text: string; low?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-3.25 border-t px-5 py-3.25 transition-colors hover:bg-muted/60 phone:px-4">
      <span
        className={cn(
          "grid h-10 min-w-10 shrink-0 place-items-center rounded-[10px] px-1.5 text-lg font-semibold tabular-nums",
          count === 0 ? "bg-muted text-muted-foreground" : low ? "bg-warning-subtle text-warning" : "bg-accent-subtle text-accent"
        )}
      >
        {count.toLocaleString("en-US")}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
      <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
