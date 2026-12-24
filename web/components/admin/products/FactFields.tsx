"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { RemoveButton } from "@/components/admin/EntryButtons";
import { FormError } from "@/components/admin/FormError";
import { FormSection } from "@/components/admin/FormSection";
import { panelLink } from "@/components/admin/Panel";
import { maxFacts, type ProductValues } from "./product-form";
import { TextField } from "./TextField";

// Short facts about the product. The ones its department asks for only need a value.
export function FactFields({ className }: { className?: string }) {
  const { control } = useFormContext<ProductValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "facts" });

  return (
    <FormSection
      title="Facts"
      className={className}
      aside={
        fields.length < maxFacts && (
          <button type="button" className={panelLink} onClick={() => append({ name: "", value: "", asked: false })}>
            Add a fact
          </button>
        )
      }
    >
      <p className="text-muted-foreground">A list on the product&apos;s page. Empty ones are left out.</p>
      {fields.some((fact) => fact.asked) && (
        <div className="grid items-start gap-4 @lg:grid-cols-2">
          {fields.map((fact, i) => fact.asked && <TextField key={fact.id} name={`facts.${i}.value`} label={fact.name} />)}
        </div>
      )}
      {fields.map(
        (fact, i) =>
          !fact.asked && (
            <div key={fact.id} role="group" aria-label={`Fact ${i + 1}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <TextField name={`facts.${i}.name`} label="Fact" placeholder="Material" />
              <TextField name={`facts.${i}.value`} label="Value" placeholder="Merino wool" className="@max-md:col-span-2 @max-md:row-start-2" />
              <RemoveButton label={`fact ${i + 1}`} className="mt-6 h-(--field-height)" onRemove={() => remove(i)} />
            </div>
          ),
      )}
      <FormError name="facts" />
    </FormSection>
  );
}
