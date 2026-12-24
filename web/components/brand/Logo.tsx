import Image from "next/image";
import { cn } from "@/lib/utils";

type MarkProps = {
  // The store's own logo from Theme and brand. Without one, a ring swept through the brand glows.
  logoUrl?: string | null;
  className?: string;
};

// The mark. Decorative, so screen readers skip it: the store's name is always beside it or named nearby.
export function LogoMark({ logoUrl, className }: MarkProps) {
  if (logoUrl) {
    return (
      <span aria-hidden className={cn("relative size-7 shrink-0 overflow-hidden rounded-[9px]", className)}>
        <Image src={logoUrl} alt="" fill sizes="32px" className="object-contain" />
      </span>
    );
  }
  return <span aria-hidden className={cn("size-6 shrink-0 brand-ring", className)} />;
}

// The mark and the store's name. The name is real text, so it reads as the store's name.
export function Logo({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      <LogoMark logoUrl={logoUrl} />
      <span className="line-clamp-2 text-[19px]/[1.15] font-semibold tracking-[-0.03em] [overflow-wrap:anywhere]">{name}</span>
    </span>
  );
}
