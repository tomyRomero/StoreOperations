import Link from "next/link";
import { Button } from "@/components/ui/button";

// Under the page's title, in place of its orders
export function NoOrders() {
  return (
    <div className="grid justify-items-start gap-5">
      <p className="text-[17px] text-muted-foreground">No orders yet. When you place an order, you can follow it here.</p>
      <Button asChild size="pill">
        <Link href="/products">Shop everything</Link>
      </Button>
    </div>
  );
}
