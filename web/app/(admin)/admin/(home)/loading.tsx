import { Panel } from "@/components/admin/Panel";
import { HeaderSkeleton, ListSkeleton } from "@/components/admin/Skeletons";
import { Loading } from "@/components/shared/Loading";
import { Skeleton, SkeletonLine } from "@/components/ui/skeleton";

// The figures and the sales over time, beside what the day needs. That comes first where there's one column.
export default function DashboardLoading() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:flex max-[1000px]:flex-col max-[1000px]:items-stretch phone:gap-3.5">
        <Panel className="max-[1000px]:order-1">
          <div className="grid grid-cols-2 gap-px border-b bg-border @xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="bg-card px-5 pb-3.75 pt-4 text-sm phone:px-4 phone:py-3.25">
                <SkeletonLine className="w-16" />
                <div className="text-[25px]/tight phone:text-[22px]/tight">
                  <SkeletonLine className="w-20" />
                </div>
                <SkeletonLine className="w-12" />
              </div>
            ))}
          </div>
          <div className="p-5 phone:p-3.5">
            <Skeleton className="h-67 rounded-field" />
          </div>
        </Panel>
        <ListSkeleton count={5} className="h-98" />
      </div>
    </Loading>
  );
}
