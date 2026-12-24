"use client";

import { startTransition, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  // What it looks through: "Order, customer or email"
  placeholder: string;
  className?: string;
};

// Searches 0.3s after typing stops. Until then it shows what's typed, and otherwise the search in the address, so a
// shared link, "Show all" and the back button each have the last word. A new search keeps the list's other filters but
// goes back to page 1.
export function ListSearch({ label, placeholder, className }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [typed, setTyped] = useState<string | null>(null);

  useEffect(() => {
    if (typed === null) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (typed.trim()) params.set("q", typed);
      else params.delete("q");
      params.delete("page");
      const query = params.toString();
      // Together, so the field never goes back to the search before this one
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        setTyped(null);
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [typed, pathname, router, searchParams]);

  return (
    <div role="search" className={cn("relative w-67 phone:w-full", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4.25 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={typed ?? searchParams.get("q") ?? ""}
        onChange={(event) => setTyped(event.target.value)}
        className="h-(--button-height) pl-9"
      />
    </div>
  );
}
