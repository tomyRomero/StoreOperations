import Link from "next/link";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";

export function EmptyCart({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Message
      title="Nothing in here yet"
      action={
        <Button asChild size="pill">
          <Link href="/products" onClick={onNavigate}>
            Shop everything
          </Link>
        </Button>
      }
    >
      What you add shows up here.
    </Message>
  );
}
