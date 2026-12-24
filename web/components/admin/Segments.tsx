"use client";

import { cn } from "@/lib/utils";

type Props<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
  className?: string;
} & ({ label: string; labelledBy?: undefined } | { label?: undefined; labelledBy: string });

// A choice between a few, side by side, that applies at once
export function Segments<T extends string>({ value, onChange, options, label, labelledBy, className }: Props<T>) {
  return (
    <div role="group" aria-label={label} aria-labelledby={labelledBy} className={cn("flex h-9.5 rounded-[9px] bg-muted p-0.75 phone:h-11", className)}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn(
            "flex-1 whitespace-nowrap rounded-[7px] px-3.25 text-[14.5px] font-medium transition-colors",
            value === key ? "bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.14)] dark:bg-chip" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
