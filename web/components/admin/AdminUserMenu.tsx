"use client";

import { useRef } from "react";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCurrentUser } from "@/components/CurrentUserProvider";
import { personName } from "@/lib/format";
import { useSignOut } from "@/lib/use-sign-out";
import { leaveBy } from "./LeaveGuard";

// Who is signed in, and the way out
export function AdminUserMenu() {
  const user = useCurrentUser();
  const signOut = useSignOut();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger ref={trigger} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-foreground/5 rail:justify-center rail:px-0">
        <Avatar username={user.username} />
        <span className="grid min-w-0 flex-1 leading-snug rail:sr-only">
          <span className="truncate font-medium">{personName(user.username)}</span>
          <span className="text-sm text-muted-foreground">Admin</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground rail:hidden" aria-hidden />
        <span className="sr-only">, account menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="truncate text-sm font-normal">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => leaveBy(() => void signOut("/"), trigger.current)}>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Avatar({ username }: { username: string }) {
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-sm font-semibold uppercase text-accent">
      {username.slice(0, 2)}
    </span>
  );
}
