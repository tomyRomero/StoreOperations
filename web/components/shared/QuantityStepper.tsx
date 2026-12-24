"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  // What's being counted, for screen readers: "Quantity of Dipped mug"
  label?: string;
  size?: "sm" | "md";
  className?: string;
};

// − [n] +, kept between min and max, in the shape of the buttons. The number is announced as it changes. Its
// buttons don't use the disabled attribute, which would drop the focus of whoever just pressed one.
export function QuantityStepper({ value, onChange, min = 1, max = 99, disabled, label = "Quantity", size = "md", className }: Props) {
  const button = cn(
    "inline-flex items-center justify-center rounded-button text-foreground transition-colors hover:bg-surface-3 aria-disabled:pointer-events-none aria-disabled:opacity-40",
    size === "sm" ? "h-9 w-9.5 max-lg:size-11" : "size-11",
  );

  const canLower = !disabled && value > min;
  const canRaise = !disabled && value < max;

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex shrink-0 items-center rounded-button border border-input", size === "sm" ? "h-10 max-lg:h-11.5" : "h-14.5 px-1.5", className)}
    >
      <button type="button" className={button} onClick={() => canLower && onChange(value - 1)} aria-disabled={!canLower} aria-label="One less">
        <Minus className="size-4" aria-hidden />
      </button>
      <output aria-live="polite" className={cn("text-center font-semibold tabular-nums", size === "sm" ? "min-w-5 text-[15px]" : "min-w-6 text-base")}>
        {value}
      </output>
      <button type="button" className={button} onClick={() => canRaise && onChange(value + 1)} aria-disabled={!canRaise} aria-label="One more">
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
