import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// The settings beside the store as they make it look; on a phone the settings come first (StorefrontEditor)
export default function StorefrontLoading() {
  return (
    <div data-bleed>
      <Loading className="grid h-[calc(100dvh-3.875rem-var(--demo-bar))] grid-cols-[372px_minmax(0,1fr)] max-[1180px]:grid-cols-[320px_minmax(0,1fr)] max-[1000px]:grid-cols-[300px_minmax(0,1fr)] phone:flex phone:h-auto phone:flex-col">
        <Skeleton className="mx-4 mt-4 hidden h-12 rounded-field phone:block" />
        <div className="grid content-start gap-6 border-r py-6 pl-9 pr-7 max-[1180px]:px-6 phone:border-0 phone:px-4 phone:pt-5">
          <div className="text-2xl">
            <SkeletonLine className="w-48" />
          </div>
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <div className="p-5 pt-19 phone:hidden">
          <Skeleton className="h-full rounded-card" />
        </div>
      </Loading>
    </div>
  );
}
