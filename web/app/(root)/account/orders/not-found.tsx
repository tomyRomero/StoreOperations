import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/shared/Message";

export default function OrderNotFound() {
  return (
    <Message
      title="We couldn't find that order"
      heading="h1"
      action={
        <Button asChild size="pill">
          <Link href="/account/orders">See your orders</Link>
        </Button>
      }
    >
      Check the order number in your confirmation email, or pick it from your orders.
    </Message>
  );
}
