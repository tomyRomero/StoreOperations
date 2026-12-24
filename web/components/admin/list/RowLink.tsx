import Link from "next/link";
import { cn } from "@/lib/utils";

// What a table's row is called, and the way into it: a click anywhere on the row follows it
export function RowLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} data-row className={cn("font-medium after:absolute after:inset-0 after:z-1", className)}>
      {children}
    </Link>
  );
}
