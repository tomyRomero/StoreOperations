import { OrderSkeleton } from "@/components/account/Skeletons";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";

export default function AccountOrderLoading() {
  return (
    <div className="grid gap-3">
      <Breadcrumbs items={[{ label: "Your orders", href: "/account/orders" }]} />
      <OrderSkeleton />
    </div>
  );
}
