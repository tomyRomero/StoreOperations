import Link from "next/link";
import { ChevronRight } from "lucide-react";

// A section's title, and the way to all of it
export function SectionHead({ id, title, href }: { id: string; title: string; href?: string }) {
  return (
    <div className="mb-4.5 flex items-baseline justify-between gap-4 lg:mb-6.5">
      <h2 id={id} className="text-h2">
        {title}
      </h2>
      {href && (
        <Link href={href} className="group/all inline-flex shrink-0 items-center gap-1 py-2 text-[15px] font-medium leading-tight">
          See all
          <span className="sr-only">: {title}</span>
          <ChevronRight className="size-4.5 transition-transform duration-200 group-hover/all:translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
