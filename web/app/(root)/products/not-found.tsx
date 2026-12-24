import Link from "next/link";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";

// An old link to a product the store no longer sells, or a mistyped address
export default function ProductNotFound() {
  return (
    <div className="container">
      <Message
        title="We couldn't find that product"
        heading="h1"
        action={
          <Button asChild size="pill">
            <Link href="/products">See everything</Link>
          </Button>
        }
      >
        It may have sold out for good, or the link is wrong.
      </Message>
    </div>
  );
}
