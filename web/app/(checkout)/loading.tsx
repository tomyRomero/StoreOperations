import { bagColumns } from "@/components/cart/CartSkeleton";
import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Either step of checkout: its form, beside what's being bought (CheckoutFrame)
export default function CheckoutLoading() {
  return (
    <div className="container pb-15 pt-5 lg:pb-24 lg:pt-9">
      <Loading className={cn(bagColumns, "gap-6")}>
        <Skeleton className="h-13.5 rounded-field lg:hidden" />
        <div>
          <div className="mb-5 text-[36px]/none lg:mb-7 lg:text-[44px]/none">
            <SkeletonLine className="w-48" />
          </div>
          <div className="border-t py-6">
            <div className="flex min-h-9 items-center gap-3.5 text-[23px]">
              <Skeleton className="size-7.5 rounded-full" />
              <SkeletonLine className="w-40" />
            </div>
            <Skeleton className="mt-12 h-21 rounded-field" />
            <div className="mt-4">
              <SkeletonLine className="w-36" />
            </div>
            <Skeleton className="mt-5 h-13 rounded-button" />
          </div>
        </div>
        <Skeleton className="h-80 rounded-card max-lg:hidden" />
      </Loading>
    </div>
  );
}
