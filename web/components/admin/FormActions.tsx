"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUploading } from "./ImageUpload";
import { keepFocus } from "./keep-focus";
import { LeaveGuard } from "./LeaveGuard";

// Where the top bar leaves room for them
export const formActionsId = "form-actions";

type Props = {
  // The form's id: its buttons stand outside it
  form: string;
  // What the button says while there's something to save, and once there isn't
  save?: string;
  saved?: string;
  // Making something new, which can always be tried
  isNew?: boolean;
  disabled?: boolean;
  // Saved, while the page catches up with it
  settling?: boolean;
};

const saveId = "form-save";
const kept = keepFocus("save");

const noChanges = () => () => {};

// A console form's save and undo, and whether there's anything to save. They stay in the top bar however long the
// form is, so saving never means scrolling back. A save waits for a picture that's still uploading. Leaving with
// something unsaved asks first, and a save that's refused goes to the first fault on the page (the form sets
// shouldFocusError to false, which goes by the order of its fields).
export function FormActions({ form, save = "Save", saved = "Saved", isNew = false, disabled = false, settling = false }: Props) {
  const { formState, reset } = useFormContext();
  const { isDirty, submitCount, errors } = formState;
  const saving = formState.isSubmitting || settling;
  const uploading = useUploading();
  const bar = useSyncExternalStore(noChanges, () => document.getElementById(formActionsId), () => null);

  // The form starts again from what was saved, so anything typed in the meantime would be lost.
  // It comes first: a fault can't take the focus while the form is still closed. The field that had it can't keep it.
  useEffect(() => {
    if (saving) document.getElementById(saveId)?.focus();
    document.getElementById(form)?.toggleAttribute("inert", saving);
  }, [saving, form]);

  useEffect(() => {
    if (submitCount === 0) return;
    const fault = document.getElementById(form)?.querySelector<HTMLElement>('[data-refusal], [aria-invalid="true"], [role="alert"]');
    fault?.scrollIntoView({ block: "center" });
    fault?.focus({ preventScroll: true });
  }, [submitCount, form]);

  if (!bar) return null;

  const unsaved = isDirty || uploading;
  const canSave = isNew || unsaved;
  const wrong = Object.keys(errors).length > 0;
  return createPortal(
    <div data-saves className="flex items-center gap-2 phone:w-full">
      <p role="status" className="ml-2 mr-1 whitespace-nowrap font-medium text-warning phone:ml-0 phone:mr-auto">
        {uploading ? "Uploading a picture" : wrong ? "Some fields need a fix" : isDirty ? "Not saved" : ""}
      </p>
      {isDirty && (
        <Button
          variant="outline"
          disabled={saving}
          onClick={() => {
            reset();
            document.getElementById(saveId)?.focus();
          }}
        >
          Undo
        </Button>
      )}
      <Button
        id={saveId}
        ref={kept}
        type="submit"
        form={form}
        variant="action"
        loading={saving}
        aria-disabled={disabled || uploading || !canSave}
        className={cn(!canSave && !saving && "bg-muted text-muted-foreground not-aria-busy:aria-disabled:opacity-100")}
      >
        {canSave || saving ? save : saved}
      </Button>
      <LeaveGuard when={unsaved} />
    </div>,
    bar
  );
}
