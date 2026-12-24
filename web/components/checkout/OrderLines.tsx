import { ProductThumb } from "@/components/products/ProductThumb";
import { formatMoney, formatMoneyBrief } from "@/lib/money";
import { cn } from "@/lib/utils";

type Line = {
  variantId: number;
  name: string;
  variantName: string;
  quantity: number;
  lineTotalCents: number;
  imageUrl: string;
  light: string | null;
  isCutOut: boolean;
  // Why it won't be bought after all. It's shown grayed, and is in none of the sums.
  gone?: string;
};

// What was, or is about to be, bought. `compact` is for the summary beside checkout.
export function OrderLines({ lines, compact = false }: { lines: Line[]; compact?: boolean }) {
  return (
    <ul className="divide-y border-b">
      {lines.map((line) => (
        <li key={line.variantId} className={cn("flex gap-4", compact ? "py-3" : "py-4")}>
          <ProductThumb
            imageUrl={line.imageUrl}
            light={line.light}
            isCutOut={line.isCutOut}
            sizes={compact ? "68px" : "92px"}
            className={cn(compact ? "size-17 rounded-field" : "size-23 rounded-[min(var(--card-radius),18px)]", line.gone && "opacity-50")}
          />
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <p className="font-medium">{line.name}</p>
            {line.gone && <p className="text-[15px] font-medium text-warning">{line.gone}</p>}
            <p className="text-[15px] text-muted-foreground">{line.variantName ? `${line.variantName}, quantity ${line.quantity}` : `Quantity ${line.quantity}`}</p>
          </div>
          <p className={cn("font-medium tabular-nums", line.gone && "text-muted-foreground")}>{formatMoneyBrief(line.lineTotalCents)}</p>
        </li>
      ))}
    </ul>
  );
}

type TotalsProps = {
  // Tax waits for the address, so the bag has none yet
  totals: { subtotalCents: number; shippingCents: number; taxCents?: number; totalCents: number; refundedCents?: number };
  // "Total" before paying, "Paid" after
  totalLabel?: string;
};

// The sums of a bag, a quote or an order
export function OrderTotals({ totals, totalLabel = "Total" }: TotalsProps) {
  const { subtotalCents, shippingCents, taxCents, totalCents, refundedCents = 0 } = totals;
  return (
    <dl className="grid gap-2 tabular-nums">
      <Sum label="Items">{formatMoney(subtotalCents)}</Sum>
      <Sum label="Shipping">{shippingCents === 0 ? "Free" : formatMoney(shippingCents)}</Sum>
      {taxCents !== undefined && <Sum label="Tax">{formatMoney(taxCents)}</Sum>}
      <div className="flex items-baseline justify-between gap-4 pt-2 text-[19px] font-semibold">
        <dt>{taxCents === undefined ? `${totalLabel} before tax` : totalLabel}</dt>
        <dd>{formatMoney(totalCents)}</dd>
      </div>
      {refundedCents > 0 && <Sum label="Refunded">{formatMoney(refundedCents)}</Sum>}
    </dl>
  );
}

function Sum({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}
