import { ProductGridSkeleton } from "@/components/products/ProductGridSkeleton";
import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// The opening's words and buttons where the photo leaves them: under it on a phone, over it on a large screen
export default function HomeLoading() {
  return (
    <Loading>
      <div className="-mt-15 pb-5 lg:mt-0 lg:flex lg:min-h-[calc(min(100svh,1000px)-4.5rem)] lg:flex-col lg:pb-5.5">
        <Skeleton className="aspect-[1080/990] rounded-none mask-[linear-gradient(#000_87%,transparent)] lg:hidden" />
        <div className="container grid max-lg:-mt-1.5 lg:justify-items-center lg:pt-8.5">
          <div className="grid w-full text-display lg:justify-items-center">
            <SkeletonLine className="w-70 lg:w-120" />
            <SkeletonLine className="w-60 lg:w-160" />
            <div className="lg:hidden">
              <SkeletonLine className="w-52" />
            </div>
          </div>
          <div className="mt-3.5 text-[17px] lg:mt-4 lg:text-[18.5px]">
            <SkeletonLine className="w-80" />
            <div className="lg:hidden">
              <SkeletonLine className="w-20" />
            </div>
          </div>
          <div className="mt-5 flex gap-2.5 lg:mt-5.5">
            <Skeleton className="h-13 w-40 rounded-button max-sm:flex-1" />
            <Skeleton className="h-13 w-32 rounded-button max-sm:flex-1" />
          </div>
        </div>
        <div className="mt-6.5 px-5 lg:container lg:mt-auto">
          <Skeleton className="h-[74px] rounded-card lg:rounded-[min(var(--card-radius)+2px,24px)]" />
        </div>
      </div>
      <div className="container pt-15 lg:pt-24">
        <div className="mb-4.5 text-h2 lg:mb-6.5">
          <SkeletonLine className="w-72 max-w-4/5" />
        </div>
        <ProductGridSkeleton />
      </div>
    </Loading>
  );
}
