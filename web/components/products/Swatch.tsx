import { cn } from "@/lib/utils";

// A dot in a value's color, for the values that have one. Decorative: the color's name is always beside it.
export function Swatch({ color, className }: { color?: string | null; className?: string }) {
  if (!color) return null;
  return <span aria-hidden className={cn("size-4 shrink-0 rounded-full border border-foreground/26", className)} style={{ backgroundColor: color }} />;
}
