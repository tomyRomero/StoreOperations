// A checkbox or radio button as a pill that fills in when chosen. The control itself is hidden; the pill
// shows its focus.
export function ChoicePill({ children, ...input }: React.ComponentProps<"input">) {
  return (
    <label className="inline-flex min-h-11.5 min-w-14 cursor-pointer items-center justify-center gap-2 rounded-button border border-input px-4.5 py-1.5 text-[15.5px] font-medium transition-colors hover:border-foreground has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ring has-disabled:cursor-not-allowed has-disabled:opacity-60 has-disabled:hover:border-input">
      <input {...input} className="sr-only" />
      {children}
    </label>
  );
}
