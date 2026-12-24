"use client";

import { usePathname } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { StoreLink } from "@/components/shared/StoreLink";
import { useDemoAccount } from "@/lib/use-demo-account";
import { cn } from "@/lib/utils";

// Says that this is a demo, and leads from the store to the console and back
export function DemoBar() {
  const inConsole = usePathname().startsWith("/admin");
  const { open, opening } = useDemoAccount("admin");

  return (
    <aside aria-label="Demo" data-demo-bar className={cn("bg-primary text-sm text-primary-foreground", inConsole && "sticky top-0 z-40 phone:static")}>
      <div className={cn("flex min-h-9 items-center gap-5 max-sm:gap-3 phone:min-h-11", inConsole ? "px-6 phone:px-4" : "container")}>
        <p className="mr-auto sm:hidden">
          <span className="font-semibold">Demo.</span> {inConsole ? "Changes aren't saved." : "No card is charged."}
        </p>
        <p className="mr-auto max-sm:hidden">
          <span className="font-semibold">Demo store.</span> {inConsole ? "Try anything: changes aren't saved." : "No card is charged and no email is sent."}
        </p>
        {inConsole ? (
          <StoreLink className={link}>Open the store</StoreLink>
        ) : (
          <button type="button" className={link} disabled={opening} onClick={() => open("/admin")}>
            Open the console
            {opening ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ArrowRight className="size-4" aria-hidden />}
          </button>
        )}
      </div>
    </aside>
  );
}

const link = "inline-flex min-h-9 shrink-0 items-center gap-1 font-semibold underline-offset-4 hover:underline phone:min-h-11";
