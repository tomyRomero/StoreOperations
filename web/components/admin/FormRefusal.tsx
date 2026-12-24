"use client";

import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/forms/FormAlert";

export type Refusal = { message: string; conflict?: boolean };

// What's said when someone else saved the same thing first. Nothing is lost: theirs is saved, and yours stays typed.
export const conflictWith = (what: string): Refusal => ({
  message: `${what} changed since you opened it, so nothing was saved. What you typed stays here until you load the latest version.`,
  conflict: true,
});

// Why a console form as a whole was refused
export function FormRefusal({ refusal }: { refusal: Refusal | null }) {
  const router = useRouter();
  if (!refusal) return null;

  return (
    // Takes the focus, so a refused save is where the keyboard is
    <div data-refusal tabIndex={-1} className="rounded-field">
      <FormAlert>
        <span>
          {refusal.message}{" "}
          {refusal.conflict && (
            <button type="button" onClick={() => router.refresh()} className="font-semibold underline underline-offset-3">
              Load the latest version
            </button>
          )}
        </span>
      </FormAlert>
    </div>
  );
}
