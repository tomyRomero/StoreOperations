import { ChevronDown } from "lucide-react";
import { fieldClasses } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// The browser's own select, with the store's arrow. A class goes to the select, and one for its place to its frame.
export function NativeSelect({ className, frameClassName, ...props }: React.ComponentProps<"select"> & { frameClassName?: string }) {
  return (
    <span className={cn("relative block", frameClassName)}>
      <select className={cn(fieldClasses, "h-(--field-height) cursor-pointer appearance-none truncate pl-3 pr-8", className)} {...props} />
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2" aria-hidden />
    </span>
  );
}
