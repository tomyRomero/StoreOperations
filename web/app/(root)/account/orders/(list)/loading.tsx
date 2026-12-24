import { OrderRowsSkeleton } from "@/components/account/Skeletons";
import { Loading } from "@/components/shared/Loading";

export default function OrdersLoading() {
  return (
    <div className="grid gap-6">
      <h1 className="text-h1">Your orders</h1>
      <Loading label="Loading your orders">
        <OrderRowsSkeleton count={5} />
      </Loading>
    </div>
  );
}
