"use client";

import { startTransition, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/use-toast";

// Opens the demo's console or its sample customer's account, without a password. The contract doesn't name these
// two addresses, because no other store has them.
export function useDemoAccount(account: "admin" | "customer") {
  const router = useRouter();
  const [opening, startOpening] = useTransition();

  const open = (goTo: string) =>
    startOpening(async () => {
      const opened = await fetch(`/api/demo/${account}`, { method: "POST" }).then(({ ok }) => ok, () => false);
      if (!opened) {
        toast({ title: "That didn't open", description: "The demo isn't answering right now. Try again in a minute.", variant: "destructive" });
        return;
      }
      startTransition(() => {
        router.push(goTo);
        router.refresh();
      });
    });

  return { open, opening };
}
