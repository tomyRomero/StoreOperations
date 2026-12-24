import { OrderPanelSkeleton, OrderRowsSkeleton } from "@/components/account/Skeletons";
import { Loading } from "@/components/shared/Loading";
import { SkeletonLine } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return (
    <Loading>
      <div className="mb-6 text-h1 lg:mb-7">
        <SkeletonLine className="w-52" />
      </div>
      <OrderPanelSkeleton />
      <div className="pt-9 lg:pt-11">
        <OrderRowsSkeleton count={2} />
      </div>
    </Loading>
  );
}
