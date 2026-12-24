import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/shared/Message";
import { getStoreSettings } from "@/lib/data/catalog";

export default async function GuestOrderNotFound() {
  const { demo } = await getStoreSettings();

  return (
    <div className="container">
      <Message
        title="We couldn't find that order"
        heading="h1"
        action={
          <Button asChild size="pill">
            <Link href="/orders/find">Find your order</Link>
          </Button>
        }
      >
        {demo
          ? "The demo starts over every night, and its orders with it."
          : "The link may be cut short. Open it again from your confirmation email, or have it sent to you again."}
      </Message>
    </div>
  );
}
