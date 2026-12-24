import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";
import { Panel } from "./Panel";
import { HeaderSkeleton, RowsSkeleton } from "./Skeletons";

// On the way to one of the console's lists. Within it, the rows on screen stay until the next ones are here.
export function ListLoading({ photos }: { photos?: boolean }) {
  return (
    <Loading>
      <HeaderSkeleton />
      <Panel>
        <div className="flex h-16.25 items-center justify-between gap-2.5 border-b px-5 phone:h-auto phone:flex-col phone:items-stretch phone:px-3.5 phone:py-3">
          <Skeleton className="h-9 w-72 max-w-full rounded-lg phone:my-1.5 phone:h-11" />
          <Skeleton className="h-9 w-64 rounded-field phone:h-11 phone:w-full" />
          <Skeleton className="hidden h-11 rounded-field phone:block" />
        </div>
        <div className="flex h-10.5 items-center gap-20 border-b px-5 text-sm phone:hidden">
          <SkeletonLine className="w-20" />
          <SkeletonLine className="w-16" />
        </div>
        <RowsSkeleton count={10} photos={photos} />
      </Panel>
    </Loading>
  );
}
