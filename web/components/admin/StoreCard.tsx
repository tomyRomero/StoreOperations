"use client";

import { ArrowUpRight } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { StoreLink } from "@/components/shared/StoreLink";
import { useStoreBrand } from "@/components/StoreBrandProvider";

// The store this console runs, and the way to it
export function StoreCard({ storeName }: { storeName: string }) {
  const { logoUrl } = useStoreBrand();

  return (
    <StoreLink className="flex items-center gap-2 rounded-[10px] border bg-card p-2.5 transition-colors hover:bg-muted rail:justify-center">
      <LogoMark logoUrl={logoUrl} className="size-6" />
      <span className="grid min-w-0 flex-1 rail:sr-only">
        <span className="truncate font-medium leading-tight">{storeName}</span>
        <span className="whitespace-nowrap text-sm text-muted-foreground">Open the store</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground rail:hidden" aria-hidden />
    </StoreLink>
  );
}
