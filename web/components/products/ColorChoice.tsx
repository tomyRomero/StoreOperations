import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"input">, "size"> & {
  color: string;
  name: string;
  // Read out after the color's name, such as "sold out"
  note?: string;
  // The value the form sends, when that isn't the color's name
  field: string;
  // The circle's size, such as "size-11"
  className?: string;
  // Under the circle at all times, where there's no pointer to hover with
  showName?: boolean;
};

// A checkbox or radio button as a circle of its color. Its name is its label, and shows under it on hover and focus.
export function ColorChoice({ color, name, note, field, className, showName = false, ...input }: Props) {
  return (
    <label className={cn("group/color relative cursor-pointer", showName && "grid justify-items-center gap-2 text-sm")}>
      <input {...input} name={field} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "block rounded-full border border-foreground/26 outline-offset-3 outline-foreground peer-checked:outline-2 peer-focus-visible:outline-3 peer-focus-visible:outline-ring",
          note && "bg-[linear-gradient(to_top_right,transparent_calc(50%-1px),var(--card)_calc(50%-1px)_calc(50%+1px),transparent_calc(50%+1px))]",
          className,
        )}
        style={{ backgroundColor: color }}
      />
      <span
        className={cn(
          !showName &&
            "pointer-events-none absolute left-1/2 top-full z-20 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-[13px] font-medium text-primary-foreground opacity-0 transition-opacity duration-[120ms] group-hover/color:opacity-100 peer-focus-visible:opacity-100",
        )}
      >
        {name}
        {note && `, ${note}`}
      </span>
    </label>
  );
}
