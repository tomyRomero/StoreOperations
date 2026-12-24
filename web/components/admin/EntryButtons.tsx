import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// For a button that's about to go: focus moves to its FormSection instead of the top of the page
export function focusSection(button: HTMLElement) {
  button.closest<HTMLElement>("[data-form-section]")?.focus({ preventScroll: true });
}

// The buttons beside an entry of a form's list. The label names the entry, such as "photo 2".

type MoveProps = { label: string; index: number; count: number; onMove: (from: number, to: number) => void };

export function MoveButtons({ label, index, count, onMove }: MoveProps) {
  const button = { type: "button", variant: "ghost", size: "icon-sm" } as const;

  return (
    <>
      <Button {...button} aria-disabled={index === 0} aria-label={`Move ${label} earlier`} onClick={() => onMove(index, index - 1)}>
        <ArrowUp aria-hidden />
      </Button>
      <Button {...button} aria-disabled={index === count - 1} aria-label={`Move ${label} later`} onClick={() => onMove(index, index + 1)}>
        <ArrowDown aria-hidden />
      </Button>
    </>
  );
}

type RemoveProps = { label: string; disabled?: boolean; className?: string; onRemove: () => void; children?: React.ReactNode };

export function RemoveButton({ label, disabled, className, onRemove, children }: RemoveProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={disabled}
      className={className}
      aria-label={`Remove ${label}`}
      onClick={(event) => {
        focusSection(event.currentTarget);
        onRemove();
      }}
    >
      <X aria-hidden />
      {children}
    </Button>
  );
}
