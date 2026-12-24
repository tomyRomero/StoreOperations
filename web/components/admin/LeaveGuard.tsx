"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// As much of the browser's Navigation API as this needs; TypeScript doesn't know it yet
type NavigateEvent = Event & { navigationType: string; destination: { key: string } };
type Navigation = EventTarget & { traverseTo: (key: string) => void };

// A click that would leave this page in this tab
function linkIn(event: MouseEvent): URL | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || (link.target && link.target !== "_self") || link.origin !== location.origin) return null;
  const to = new URL(link.href);
  return to.pathname === location.pathname && to.search === location.search ? null : to;
}

let ask: typeof leaveBy | null = null;

// For a way out that isn't a link, such as signing out: at once, or after the open form has asked. `opener` takes the
// focus back on staying, when what was pressed is gone by then.
export function leaveBy(leave: () => void, opener?: HTMLElement | null) {
  if (ask) ask(leave, opener);
  else leave();
}

// While a form has something that isn't saved, leaving it asks first: by a link, by the back button, by signing out, or
// by closing or reloading the tab, where the browser asks in its own words.
export function LeaveGuard({ when }: { when: boolean }) {
  const router = useRouter();
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const leaving = useRef(false);
  const cameFrom = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!when) return;
    const navigation = (window as { navigation?: Navigation }).navigation;

    const onClick = (event: MouseEvent) => {
      const to = linkIn(event);
      if (!to || leaving.current) return;
      event.preventDefault();
      event.stopPropagation();
      setLeave(() => () => {
        leaving.current = true;
        router.push(to.pathname + to.search + to.hash);
      });
    };
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as NavigateEvent;
      if (navigationType !== "traverse" || !event.cancelable || leaving.current) return;
      event.preventDefault();
      setLeave(() => () => {
        leaving.current = true;
        navigation?.traverseTo(destination.key);
      });
    };
    const onUnload = (event: BeforeUnloadEvent) => !leaving.current && event.preventDefault();

    ask = (leave, opener) => {
      cameFrom.current = opener ?? null;
      setLeave(() => leave);
    };
    // Ahead of the link's own handler, which would already move on
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      ask = null;
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [when, router]);

  return (
    <AlertDialog open={leave !== null} onOpenChange={(open) => !open && setLeave(null)}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!cameFrom.current) return;
          event.preventDefault();
          cameFrom.current.focus();
          cameFrom.current = null;
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>What you changed on this page isn&apos;t saved yet, and it&apos;s gone once you leave.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay here</AlertDialogCancel>
          <AlertDialogAction onClick={() => leave?.()}>Leave without saving</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
