"use client";

import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MoveButtons, RemoveButton } from "@/components/admin/EntryButtons";
import { FormActions } from "@/components/admin/FormActions";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { FormSection } from "@/components/admin/FormSection";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { panelLink } from "@/components/admin/Panel";
import { useSave } from "@/components/admin/use-save";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/browser";
import type { AdminCategory } from "@/lib/api/types";
import { image, text } from "@/lib/validation/fields";
import * as z from "@/lib/validation/zod";

const maxFacts = 8;

const FormSchema = z.object({
  name: text(50).min(1, "Enter a name"),
  line: text(120),
  image: image.refine((chosen) => chosen !== null, "Upload an image"),
  facts: z.array(
    z.object({
      name: text(40).min(1, "Enter a name").regex(/^[^:]*$/, "Use a name without a colon"),
    }),
  ),
});

type Values = z.infer<typeof FormSchema>;

// Adds a category, or changes its name, its line, its picture and the facts it asks for. An edit is saved with the
// version it was opened at, so another admin's change in between isn't overwritten.
export function CategoryForm({ category }: { category: AdminCategory | null }) {
  const form = useForm<Values>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      name: category?.name ?? "",
      line: category?.line ?? "",
      image: category && { key: category.imageKey, url: category.imageUrl },
      facts: category?.facts.map((name) => ({ name })) ?? [],
    },
    shouldFocusError: false,
  });
  const facts = useFieldArray({ control: form.control, name: "facts" });

  const { save, settling, refusal } = useSave(form, {
    what: "This department",
    send: ({ name, line, image, facts }) => {
      const body = { name, line: line || null, imageKey: image!.key, facts: facts.map((fact) => fact.name) };
      return category
        ? api.PUT("/api/admin/categories/{id}", { params: { path: { id: category.id } }, body: { ...body, rowVersion: category.rowVersion } })
        : api.POST("/api/admin/categories", { body });
    },
    // The API names a fact by its place, such as facts[1]
    fieldFor: (field) => (field === "imageKey" ? "image" : field.replace(/^facts\[(\d+)\]$/, "facts.$1.name")),
    saved: ({ name }) => (category ? { title: "Department saved" } : { title: `${name} added`, goTo: "/admin/categories" }),
  });

  return (
    <Form {...form}>
      <form id="category-form" method="post" className="grid gap-4.5 phone:gap-3.5" onSubmit={save} noValidate>
        <FormRefusal refusal={refusal} />
        <div className="grid grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:grid-cols-1 phone:gap-3.5">
          <div className="grid gap-4.5 phone:gap-3.5">
            <FormSection title="Details">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="line"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Short line (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormDescription>Under its name, at the top of its page in the store.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>
            <FormSection
              title="Facts to ask for"
              aside={
                facts.fields.length < maxFacts && (
                  <button type="button" className={panelLink} onClick={() => facts.append({ name: "" })}>
                    Add a fact
                  </button>
                )
              }
            >
              <p className="text-muted-foreground">What to say about each product here, such as its material. They&apos;re filters in the store too, in this order. Up to {maxFacts}.</p>
              {facts.fields.length > 0 && (
                <ol className="grid gap-2">
                  {facts.fields.map((fact, i) => (
                    <li key={fact.id} className="flex items-start gap-2">
                      <FormField
                        control={form.control}
                        name={`facts.${i}.name`}
                        render={({ field }) => (
                          <FormItem className="min-w-0 flex-1">
                            <FormLabel className="sr-only">Fact {i + 1}</FormLabel>
                            <FormControl>
                              <Input placeholder="Material" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="flex pt-0.75">
                        <MoveButtons label={`fact ${i + 1}`} index={i} count={facts.fields.length} onMove={facts.move} />
                        <RemoveButton label={`fact ${i + 1}`} onRemove={() => facts.remove(i)} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </FormSection>
          </div>
          <FormSection title="Picture">
            <FormField
              control={form.control}
              name="image"
              render={({ field, fieldState }) => (
                <FormItem>
                  <ImageUpload
                    label="On its tile and in the menu"
                    imageUrl={field.value?.url ?? null}
                    invalid={fieldState.invalid}
                    frameClassName="aspect-4/3 w-full"
                    className="grid"
                    onUploaded={(key, url) => {
                      field.onChange({ key, url });
                      form.clearErrors("image");
                    }}
                    onError={(message) => form.setError("image", { message })}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>
        </div>
        <FormActions form="category-form" {...(!category && { isNew: true, save: "Add department" })} settling={settling} />
      </form>
    </Form>
  );
}
