import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// Orders to come, as a list has them (OrderCard)
export function OrderRowsSkeleton({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className="flex items-center gap-4 border-b py-4">
      <Skeleton className="size-17 rounded-field" />
      <div className="flex-1">
        <SkeletonLine className="w-24" />
        <SkeletonLine className="w-40 max-w-full" />
      </div>
      <SkeletonLine className="w-14" />
    </div>
  ));
}

// The panel that says where an order is (OrderPanel)
export function OrderPanelSkeleton() {
  return (
    <div className="h-110 rounded-stage border bg-card px-5.5 py-7 sm:h-102 lg:px-12 lg:pt-11">
      <div className="text-[36px]/[1.03] lg:text-[44px]/[1.03]">
        <SkeletonLine className="w-52" />
        <SkeletonLine className="w-64 max-w-full" />
      </div>
      <div className="mt-3">
        <SkeletonLine className="w-48" />
      </div>
      <Skeleton className="mt-5 h-13 w-40 rounded-button" />
    </div>
  );
}

// An order's page: where it is, then what's in it beside where it goes (OrderDetails)
export function OrderSkeleton() {
  return (
    <Loading label="Loading your order">
      <OrderPanelSkeleton />
      <div className="grid gap-9 pt-9 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16 lg:pt-11">
        <div>
          <OrderRowsSkeleton count={2} />
        </div>
        <div className="max-lg:hidden">
          <SkeletonLine className="w-28" />
          <SkeletonLine className="w-44" />
          <SkeletonLine className="w-36" />
        </div>
      </div>
    </Loading>
  );
}
