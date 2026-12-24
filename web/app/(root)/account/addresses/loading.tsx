import { Loading } from "@/components/shared/Loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function AddressesLoading() {
  return (
    <div className="grid gap-6">
      <h1 className="text-h1">Addresses</h1>
      <Loading label="Loading your addresses" className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-43 rounded-card" />
      </Loading>
    </div>
  );
}
