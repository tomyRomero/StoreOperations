"use client";

import { useState } from "react";
import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";

// Which rows of the current page are ticked. Only ids still on the page count, so turning the page or
// filtering never leaves invisible rows selected.
export function useSelection<Id extends string | number>(ids: Id[]) {
  const [ticked, setTicked] = useState<Id[]>([]);
  const selected = ticked.filter((id) => ids.includes(id));

  return {
    selected,
    isSelected: (id: Id) => selected.includes(id),
    toggle: (id: Id) => setTicked(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]),
    toggleAll: () => setTicked(selected.length === ids.length ? [] : [...ids]),
    clear: () => setTicked([]),
    all: ids.length > 0 && selected.length === ids.length,
    some: selected.length > 0 && selected.length < ids.length,
  };
}

// Where focus goes once the bar has left with the button that was pressed: back to the list's first box
export function focusList() {
  const boxes = document.querySelectorAll<HTMLInputElement>("table input[type=checkbox]");
  [...boxes].find((box) => box.offsetParent)?.focus();
}

type CheckboxProps = { label: string; checked: boolean; indeterminate?: boolean; onChange: () => void };

// A native checkbox, so it works with the keyboard and screen readers without extra code. What can be clicked is wider
// than the box, and above the link that covers the row.
export function SelectBox({ label, checked, indeterminate = false, onChange }: CheckboxProps) {
  return (
    <label className="relative z-2 -m-3 grid size-11 cursor-pointer place-items-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={onChange}
        ref={(element) => {
          if (element) element.indeterminate = indeterminate;
        }}
        className="peer size-5 cursor-pointer appearance-none rounded-md border-[1.5px] border-input bg-card checked:border-action checked:bg-action indeterminate:border-action indeterminate:bg-action"
      />
      <Check aria-hidden className="pointer-events-none absolute hidden size-3.5 text-white peer-checked:block" strokeWidth={3} />
      <Minus aria-hidden className="pointer-events-none absolute hidden size-3.5 text-white peer-indeterminate:block" strokeWidth={3} />
    </label>
  );
}

type BulkBarProps = {
  // useSelection's
  selection: { selected: unknown[]; all: boolean; toggleAll: () => void; clear: () => void };
  noun: string;
  children: React.ReactNode;
};

// What can be done with the ticked rows. It floats at the bottom of the screen, over a phone's own bar, for as long as
// anything is ticked.
export function BulkBar({ selection, noun, children }: BulkBarProps) {
  const count = selection.selected.length;

  return (
    <>
      {/* Always on the page: screen readers miss a live region that appears together with its text,
          so the first tick would go unannounced if this lived inside the bar */}
      <p className="sr-only" aria-live="polite">
        {count === 0 ? "" : `${plural(count, noun)} selected${count === 1 ? ". Actions are after the list." : ""}`}
      </p>
      {count > 0 && (
        <div
          role="region"
          aria-label={`Selected ${noun}s`}
          className="scheme-dark sticky bottom-5 z-20 mx-auto my-4.5 flex w-fit max-w-full animate-in fade-in slide-in-from-bottom-3 flex-wrap items-center gap-2 rounded-card border border-white/12 bg-[#14161c] py-2 pl-5 pr-2.5 text-white shadow-[0_14px_40px_rgb(0_0_0/0.3)] phone:bottom-22 phone:justify-center phone:pl-4"
        >
          <p className="mr-2 font-medium tabular-nums">{count} selected</p>
          {!selection.all && (
            <Button variant="outline" onClick={selection.toggleAll}>
              Select all
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              selection.clear();
              focusList();
            }}
          >
            Clear
          </Button>
          {children}
        </div>
      )}
    </>
  );
}
