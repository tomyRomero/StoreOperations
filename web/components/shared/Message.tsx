import { cn } from "@/lib/utils";

type Props = {
  title: string;
  // One sentence about what to do next
  children?: React.ReactNode;
  // Usually one primary button
  action?: React.ReactNode;
  // h1 when it's all a page shows
  heading?: "h1" | "h2" | "h3";
  role?: "alert";
  className?: string;
};

// What a page says in place of its list or itself: nothing here, nothing matched, or it failed
export function Message({ title, children, action, heading: Heading = "h2", role, className }: Props) {
  return (
    <div role={role} className={cn("grid justify-items-center gap-2.5 py-12 text-center lg:py-20 in-data-console:px-4", className)}>
      <Heading className="text-[28px]/tight font-semibold tracking-[-0.03em] in-data-console:text-[22px]/tight [overflow-wrap:anywhere]">{title}</Heading>
      {children && <p className="max-w-md text-balance text-muted-foreground">{children}</p>}
      {action && <div className="mt-2.5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
