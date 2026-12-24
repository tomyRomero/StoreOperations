import { OrderSkeleton } from "@/components/account/Skeletons";

export default function GuestOrderLoading() {
  return (
    <div className="container pt-5">
      <OrderSkeleton />
    </div>
  );
}
