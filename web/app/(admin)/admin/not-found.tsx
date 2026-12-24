import Link from "next/link";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";

// An order, product or customer that doesn't exist (or an old link to one), or a mistyped address
export default function AdminNotFound() {
  return (
    <Message
      title="We couldn't find that"
      heading="h1"
      action={
        <Button asChild>
          <Link href="/admin">Back to home</Link>
        </Button>
      }
    >
      It may have been removed, or the link is wrong.
    </Message>
  );
}
