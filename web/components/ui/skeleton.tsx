import { cn } from "@/lib/utils";

// A placeholder shaped like the content it stands in for. A gentle pulse, no shimmer.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-surface-3", className)} {...props} />;
}

// A line of text to come, as tall as the text is where it's put
function SkeletonLine({ className }: { className?: string }) {
  return (
    <div aria-hidden className="flex items-center before:content-['\200b']">
      <Skeleton className={cn("h-[0.7em]", className)} />
    </div>
  );
}

export { Skeleton, SkeletonLine };
