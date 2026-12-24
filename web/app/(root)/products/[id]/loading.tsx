import { pageStage } from "@/components/products/ProductStage";
import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <Loading className="container">
      <div className="py-3 text-[15px] lg:pb-4.5 lg:pt-5">
        <SkeletonLine className="w-28" />
      </div>
      <div className="flex flex-col max-lg:min-h-svh lg:grid lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] lg:items-start lg:gap-x-16">
        <div>
          <Skeleton className={pageStage} />
          <div className="mt-3.5 flex gap-3">
            {[0, 1, 2].map((n) => (
              <Skeleton key={n} className="h-18.5 rounded-[min(var(--card-radius),16px)] max-lg:max-w-32 max-lg:flex-1 lg:h-23 lg:w-26" />
            ))}
          </div>
        </div>
        <div>
          <div className="mt-6 text-[clamp(2.25rem,3.7vw,3.375rem)]/[1.02] lg:mt-0">
            <SkeletonLine className="w-3/4" />
          </div>
          <div className="mt-2.5 text-[26px]/tight lg:mt-3.5">
            <SkeletonLine className="w-20" />
          </div>
          <div className="mt-3 max-w-[44ch] text-[17px] lg:mt-4">
            <SkeletonLine className="w-full" />
            <SkeletonLine className="w-2/3" />
          </div>
        </div>
        {/* As in ProductPurchase. Only where it rests on the bottom of the screen: elsewhere it comes after the options,
            and how many of those there are isn't known yet. */}
        <div className="sticky bottom-0 -mx-5 mt-auto flex gap-2.5 border-t bg-background px-5 py-3 lg:hidden">
          <Skeleton className="h-14.5 w-32 rounded-button" />
          <Skeleton className="h-14.5 flex-1 rounded-button" />
        </div>
      </div>
    </Loading>
  );
}
