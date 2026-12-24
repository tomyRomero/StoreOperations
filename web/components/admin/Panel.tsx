import { useId } from "react";
import { cn } from "@/lib/utils";

type Props = {
  title?: string;
  // Beside the title: a link to all of it, or a figure
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

// A part of a console page. What's in it brings its own side padding, so a table or a list reaches the edges, and can
// measure itself against the panel (@container), whose room depends on the columns beside it.
export function Panel({ title, aside, className, children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={title && id} className={cn("@container min-w-0 overflow-clip rounded-card border bg-card", className)}>
      {title && (
        <div className="flex min-h-13 items-center justify-between gap-3 px-5 pb-2.5 pt-3.5 phone:px-4">
          <h2 id={id} className="font-sans text-[16.5px] font-semibold leading-snug tracking-[-0.015em]">
            {title}
          </h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

// A link beside a panel's title
export const panelLink = "py-1 text-[14.5px] font-medium text-accent underline-offset-3 hover:underline";
