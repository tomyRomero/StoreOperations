import { CartSkeleton } from "@/components/cart/CartSkeleton";

export default function CartLoading() {
  return (
    <div className="container pt-7 lg:pt-13">
      <h1 className="mb-6 text-h1 lg:mb-8">Your bag</h1>
      <CartSkeleton />
    </div>
  );
}
