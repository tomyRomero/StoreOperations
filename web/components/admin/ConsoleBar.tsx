"use client";

import { useState } from "react";
import { Ellipsis, LogOut } from "lucide-react";
import { useCurrentUser } from "@/components/CurrentUserProvider";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { personName } from "@/lib/format";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import { BarItems, MoreItems, barItem, moreItem, useMoreIsCurrent } from "./AdminNav";
import { leaveBy } from "./LeaveGuard";

// The sidebar's place on a phone: four sections within the thumb's reach, and the others in a sheet
export function ConsoleBar({ toShip }: { toShip: number }) {
  const [open, setOpen] = useState(false);
  const current = useMoreIsCurrent();
  const user = useCurrentUser();
  const signOut = useSignOut();

  return (
    <nav aria-label="Console" className="fixed inset-x-0 bottom-0 z-30 hidden border-t bg-card/94 px-1.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-[18px] phone:block">
      <ul className="grid grid-cols-5">
        <BarItems toShip={toShip} />
        <li>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger aria-current={current || undefined} className={cn(barItem, current && "text-accent")}>
              <Ellipsis className="size-5.5" strokeWidth={1.7} aria-hidden />
              More
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-card pb-6 text-[15px]">
              <SheetHeader>
                <SheetTitle className="font-sans text-lg">More</SheetTitle>
                <SheetDescription className="truncate">{user ? `Signed in as ${personName(user.username)}` : "The console's other sections"}</SheetDescription>
              </SheetHeader>
              <ul className="grid overflow-y-auto px-2 pt-2">
                <MoreItems onNavigate={() => setOpen(false)} />
                <li className="mt-2 border-t pt-2">
                  <button type="button" onClick={() => leaveBy(() => void signOut("/"))} className={cn(moreItem, "text-left")}>
                    <LogOut className="size-5 text-muted-foreground" strokeWidth={1.7} aria-hidden />
                    Sign out
                  </button>
                </li>
              </ul>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
