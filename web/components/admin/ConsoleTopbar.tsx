"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { StoreLink } from "@/components/shared/StoreLink";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { sectionLabel } from "./AdminNav";
import { formActionsId } from "./FormActions";

// Test keys take no real money, and without keys nobody can pay
export type Payments = "live" | "test" | "off";

const paymentNotes = {
  test: { long: "Stripe is in test mode", short: "Test mode" },
  off: { long: "Payments are off", short: "Payments off" },
};

// A phone has room for a form's buttons or for these two, not for both
const besideForm = "phone:group-has-data-saves/bar:hidden";

export function ConsoleTopbar({ payments }: { payments: Payments }) {
  const { isDemo } = useStoreBrand();
  const note = payments === "live" ? null : paymentNotes[payments];

  return (
    <header className="group/bar sticky top-(--demo-bar) z-30 flex h-15.5 items-center gap-2.5 border-b bg-background/88 px-9 backdrop-blur-[14px] max-[1180px]:px-6 phone:h-14 phone:px-4">
      <p className="mr-auto truncate font-medium phone:hidden">{sectionLabel(usePathname())}</p>
      {note && (
        <p className={cn("whitespace-nowrap rounded-full bg-warning-subtle px-2.75 py-1.25 text-sm/5 font-medium text-warning phone:mr-auto", besideForm)}>
          <span className="phone:hidden">{note.long}</span>
          <span className="hidden phone:inline">{note.short}</span>
        </p>
      )}
      <ThemeToggle className={cn(buttonVariants({ variant: "outline", size: "icon" }), "phone:ml-auto [&_svg]:size-4.5", besideForm)} />
      {/* On a phone the demo's bar has the same link right above */}
      <StoreLink className={cn(buttonVariants({ variant: "outline" }), besideForm, isDemo && "phone:hidden")}>{isDemo ? "Open the store" : "View store"}</StoreLink>
      <div id={formActionsId} className="contents" />
    </header>
  );
}
