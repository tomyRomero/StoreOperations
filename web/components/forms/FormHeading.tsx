// The title over a page that is one form, and one sentence about it
export function FormHeading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3">
      <h1 className="text-[36px] font-semibold leading-none tracking-[-0.045em] lg:text-[44px]">{title}</h1>
      <p className="text-pretty text-[17px] text-muted-foreground [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}
