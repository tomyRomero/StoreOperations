"use client";

import { useFormContext, useFormState } from "react-hook-form";

// An error that belongs to no single field, such as a list that's empty or too long
export function FormError({ name }: { name: string }) {
  const { getFieldState } = useFormContext();
  const { error } = getFieldState(name, useFormState({ name }));
  // react-hook-form keeps a list's own error in its root once the list has entries
  const message = error?.root?.message ?? error?.message;

  return message ? (
    <p role="alert" tabIndex={-1} className="text-sm font-medium text-destructive">
      {message}
    </p>
  ) : null;
}
