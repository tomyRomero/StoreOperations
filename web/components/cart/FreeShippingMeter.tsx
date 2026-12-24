import { toFreeShipping, type ShippingSettings } from "@/lib/cart";
import { formatMoneyBrief } from "@/lib/money";

// How far the bag is from free shipping. Nothing when the store has no threshold or ships everything free.
export function FreeShippingMeter({ subtotalCents, settings }: { subtotalCents: number; settings: ShippingSettings }) {
  const gap = toFreeShipping(subtotalCents, settings);
  const threshold = settings.freeShippingThresholdCents;
  if (gap === null || !threshold) return null;

  return (
    <div className="grid gap-2.5">
      <p className="text-[15px]" aria-live="polite">
        {gap === 0 ? (
          "Shipping is free on this order"
        ) : (
          <>
            Add <b className="font-semibold">{formatMoneyBrief(gap)}</b> more and shipping is free
          </>
        )}
      </p>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-3">
        <div
          className="h-full rounded-full bg-linear-to-r from-glow-pink via-glow-violet to-glow-blue transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ width: `${Math.min(100, (subtotalCents / threshold) * 100)}%` }}
        />
      </div>
    </div>
  );
}
