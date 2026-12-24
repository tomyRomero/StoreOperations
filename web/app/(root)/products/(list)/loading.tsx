import { ProductGridSkeleton } from "@/components/products/ProductGridSkeleton";
import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// On the way to the shop. Within it the filters stay, and only the products wait.
export default function ProductsLoading() {
  return (
    <Loading className="container">
      <div className="grid gap-5 pb-4.5 pt-7 lg:flex lg:items-end lg:justify-between lg:gap-8 lg:pb-7.5 lg:pt-13">
        <div className="grid gap-3 lg:w-[30%]">
          <div className="text-h1">
            <SkeletonLine className="w-64 max-w-full" />
          </div>
          <div className="text-[17px]">
            <SkeletonLine className="w-52" />
          </div>
        </div>
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-26 shrink-0 rounded-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-3.5 lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-11">
        <div className="grid gap-3 pt-1.5 max-lg:hidden">
          {["w-14", "w-24", "w-28", "w-24", "w-16", "w-36"].map((width, i) => (
            <SkeletonLine key={i} className={width} />
          ))}
        </div>
        <div className="flex gap-2 overflow-hidden py-0.5 lg:hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="grid min-w-0 content-start gap-3 lg:gap-4">
          <div className="flex min-h-11 items-center justify-between">
            <SkeletonLine className="w-24" />
            <Skeleton className="h-11 w-40 rounded-field" />
          </div>
          <ProductGridSkeleton />
        </div>
      </div>
    </Loading>
  );
}
