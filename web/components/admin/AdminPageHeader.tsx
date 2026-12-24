import Link from "next/link";
import { ChevronLeft } from "lucide-react";

type Props = {
  title: React.ReactNode;
  description?: React.ReactNode;
  // Where "back" goes on a detail or form page
  back?: { href: string; label: string };
  // The page's main buttons, on the right
  actions?: React.ReactNode;
};

export function AdminPageHeader({ title, description, back, actions }: Props) {
  return (
    <div className="mb-5 grid gap-2 phone:mb-4">
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex w-fit items-center gap-1 py-1 font-medium text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4.5" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex items-end justify-between gap-x-5 gap-y-3.5 phone:flex-wrap">
        <div className="grid min-w-0 gap-1 [overflow-wrap:anywhere]">
          <h1 className="font-sans text-[27px]/[1.15] font-semibold tracking-[-0.03em] phone:text-[25px]">{title}</h1>
          {/* Read out as a search or a filter changes what a list has found */}
          {description && (
            <p aria-live="polite" className="text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
