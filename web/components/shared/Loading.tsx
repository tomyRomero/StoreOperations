import { cn } from "@/lib/utils";

type Props = { label?: string; className?: string; children: React.ReactNode };

// A page or a part of one while it loads. What stands in for it waits a moment, so a quick answer never flashes it.
export function Loading({ label = "Loading", className, children }: Props) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn("animate-in fade-in fill-mode-backwards delay-150", className)}>
      {children}
    </div>
  );
}
