import { Loading } from "@/components/shared/Loading";
import { Skeleton } from "@/components/ui/skeleton";

// Two to a row on phones and beside the filters on small laptops, three where there's room
export const productGrid = "grid grid-cols-2 gap-2.5 md:max-lg:grid-cols-3 lg:gap-4.5 xl:grid-cols-3";

// The same grid and card shape as the real list, so nothing jumps when the products arrive
export function ProductGridSkeleton() {
  return (
    <Loading label="Loading products" className={productGrid}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-card border bg-card">
          <div className="aspect-[1/1.02]" />
          <div className="grid h-20 content-start gap-2.5 px-3.5 pt-1.5 lg:h-[72px] lg:px-5">
            <Skeleton className="h-4 w-3/4 bg-surface-3" />
            <Skeleton className="h-4 w-1/3 bg-surface-3" />
          </div>
        </div>
      ))}
    </Loading>
  );
}
