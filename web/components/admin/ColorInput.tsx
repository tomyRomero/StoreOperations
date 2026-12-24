import { Input } from "@/components/ui/input";
import { isHexColor } from "@/lib/brand-colors";

type Props = Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onChange: (color: string) => void;
  pickerLabel: string;
  // What the picker shows while there's no color
  fallback: string;
};

// A color, chosen in the browser's picker or typed as a hex
export function ColorInput({ value, onChange, pickerLabel, fallback, ...props }: Props) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        aria-label={pickerLabel}
        value={isHexColor(value) ? value : fallback}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        className="h-10 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
      />
      <Input value={value} onChange={(event) => onChange(event.target.value)} className="uppercase tabular-nums placeholder:normal-case" spellCheck={false} {...props} />
    </div>
  );
}
