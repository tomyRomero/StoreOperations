"use client";

import { Check } from "lucide-react";
import type { StoreThemeName } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function SwatchButton({ label, hex, selected, onSelect }: { label: string; hex?: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={cn(
        "grid aspect-square w-full max-w-9.5 place-items-center rounded-full ring-1 ring-inset ring-foreground/25",
        selected && "outline-2 outline-offset-3 outline-foreground focus-visible:outline-3 focus-visible:outline-ring",
        !hex && "bg-conic from-glow-pink via-glow-blue to-glow-pink"
      )}
      style={hex ? { background: hex } : undefined}
    >
      {selected && <Check className="size-4 text-white drop-shadow" aria-hidden />}
    </button>
  );
}

const pictures: Record<StoreThemeName, string> = {
  night_studio:
    "bg-[radial-gradient(60%_90%_at_20%_20%,#ff4fa3aa,transparent),radial-gradient(60%_90%_at_85%_20%,#3d8bffaa,transparent),radial-gradient(70%_90%_at_50%_60%,#8b6cff99,transparent)] bg-[#0b0b0f] font-sans text-[26px]/none font-semibold tracking-[-0.05em] text-white",
  atelier: "bg-[#f4f0e8] font-[family-name:var(--font-serif)] text-[30px]/none text-[#1c1a16]",
};

// A small picture of each theme: its page and its headlines
export function ThemePicture({ theme }: { theme: StoreThemeName }) {
  return (
    <span aria-hidden className={cn("grid h-19 place-items-center rounded-[9px]", pictures[theme])}>
      Aa
    </span>
  );
}
