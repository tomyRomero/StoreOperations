import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// An amount in dollars, with the sign in front
export function PriceInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
        $
      </span>
      <Input inputMode="decimal" className={cn("pl-6.5 pr-2", className)} {...props} />
    </div>
  );
}
