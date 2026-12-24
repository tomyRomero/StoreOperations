import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// The bag as a page has its lines beside its sums, and so has checkout
export const bagColumns = "grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-18";
// A line on that page, and its picture
export const bagRow = "gap-x-4 border-b py-4 sm:gap-x-6 sm:py-6";
export const bagPicture = "size-23 rounded-[min(var(--card-radius),18px)] sm:size-33 sm:rounded-card";

export function CartSkeleton() {
  return (
    <Loading label="Loading your bag" className={bagColumns}>
      <div>
        <div className="grid h-9.75 content-start gap-2">
          <SkeletonLine className="w-52" />
          <Skeleton className="h-1.5 rounded-full" />
        </div>
        {[0, 1].map((n) => (
          <div key={n} className={cn("flex", bagRow)}>
            <Skeleton className={cn("shrink-0", bagPicture)} />
            <div className="flex-1">
              <SkeletonLine className="w-2/3" />
              <SkeletonLine className="w-1/3" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-66 rounded-card" />
    </Loading>
  );
}
