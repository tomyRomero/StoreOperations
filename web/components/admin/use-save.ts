import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { toast } from "@/components/ui/use-toast";
import { fieldErrors, problemMessage, type ApiProblem } from "@/lib/api/problems";
import { conflictWith, type Refusal } from "./FormRefusal";

type Options<V, T> = {
  // What somebody else can have saved first: "This product"
  what: string;
  send: (values: V) => Promise<{ data?: T; error?: unknown }>;
  // What to say once it's saved, and the page to go to from a new one
  saved: (saved: T) => { title: string; description?: string; goTo?: string };
  // Brings the form into sight where something else can stand in its place
  onRefused?: () => void;
  // The form's own path of a field the API names, where that's another one
  fieldFor?: (field: string, values: V) => string;
};

// Saves a console form, which stays closed until the page shows what was saved. When it's refused, what was typed stays,
// with each fault at its field and the rest at the top.
export function useSave<V extends FieldValues, T>(form: UseFormReturn<V>, { what, send, saved, onRefused, fieldFor = (field) => field }: Options<V, T>) {
  const router = useRouter();
  const [settling, settle] = useTransition();
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  const save = form.handleSubmit(async (values) => {
    setRefusal(null);
    const { data, error } = await send(values);
    if (data) {
      form.reset(values);
      const { goTo, ...message } = saved(data);
      toast({ variant: "success", ...message });
      settle(() => (goTo ? router.push(goTo) : router.refresh()));
      return;
    }

    onRefused?.();
    if ((error as ApiProblem | undefined)?.code === "EDIT_CONFLICT") {
      setRefusal(conflictWith(what));
      return;
    }
    const faults = Object.entries(fieldErrors(error)).map(([field, message]) => ({ field: fieldFor(field, values) as FieldPath<V>, message }));
    // A list has no place for a message, only its entries do
    const placed = faults.filter(({ field }) => form.getValues(field) !== undefined && !Array.isArray(form.getValues(field)));
    placed.forEach(({ field, message }) => form.setError(field, { message }));
    const other = faults.find((fault) => !placed.includes(fault));
    if (other || placed.length === 0) setRefusal({ message: other?.message ?? problemMessage(error) });
  }, onRefused);

  return { save, settling, refusal };
}
