import { Thumb } from "@/components/admin/Thumb";
import type { AdminOrderSummary } from "@/lib/api/types";
import { plural } from "@/lib/format";

// What an order holds, by its first pictures
export function Pile({ order }: { order: Pick<AdminOrderSummary, "photos" | "lineCount" | "itemCount"> }) {
  const more = order.lineCount - order.photos.length;
  return (
    <div className="flex gap-1.25">
      {order.photos.map((photo, i) => (
        <Thumb key={i} photo={photo} size={40} />
      ))}
      {more > 0 && (
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[9px] bg-muted text-sm font-medium text-muted-foreground">
          +{more}
        </span>
      )}
      <span className="sr-only">{plural(order.itemCount, "item")}</span>
    </div>
  );
}
