"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useFieldArray, useFormContext, useFormState, useWatch } from "react-hook-form";
import { ColorInput } from "@/components/admin/ColorInput";
import { focusSection, MoveButtons, RemoveButton } from "@/components/admin/EntryButtons";
import { FormSection } from "@/components/admin/FormSection";
import { panelLink } from "@/components/admin/Panel";
import { Swatch } from "@/components/products/Swatch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { rowsLost, type VariantRow } from "@/lib/variant-rows";
import { maxOptions, newOption, newValue, rowName, type ProductValues } from "./product-form";
import { TextField } from "./TextField";
import { useUpdateRows } from "./VariantFields";

type Options = ProductValues["options"];
// Takes an option or a value out, once the admin knows which rows go with it
type Removal = { name: string; lost: VariantRow[]; options: Options; remove: () => void };

// What a customer chooses between, such as a color and a size
export function OptionFields() {
  const { control, getValues } = useFormContext<ProductValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "options" });
  const { errors } = useFormState({ control, name: "options" });
  const updateRows = useUpdateRows();
  const [open, setOpen] = useState<string[]>([]);
  const [removal, setRemoval] = useState<Removal | null>(null);

  const ask = (name: string, left: Options, take: () => void) => {
    const { options, variants } = getValues();
    const lost = rowsLost(left, variants);
    const go = () => {
      take();
      updateRows();
    };
    if (lost.length === 0) go();
    else setRemoval({ name, lost, options, remove: go });
  };

  return (
    <FormSection
      title="Options"
      fieldsClassName="gap-0"
      aside={
        fields.length < maxOptions && (
          <button
            type="button"
            className={panelLink}
            onClick={() => {
              const option = newOption();
              setOpen([...open, option.key]);
              append(option);
              updateRows();
            }}
          >
            Add an option
          </button>
        )
      }
    >
      {fields.length === 0 && <p className="text-muted-foreground">For goods that come in sizes or colors. Each variant has a price and stock of its own.</p>}
      {fields.map((option, i) => {
        const isOpen = open.includes(option.key) || Boolean(errors.options?.[i]);
        return (
          <div key={option.id} role="group" aria-label={`Option ${i + 1}`} className="grid gap-4 border-t py-3 first:border-0 first:pt-0 last:pb-0">
            <div className="flex items-start gap-3">
              {isOpen ? (
                <TextField name={`options.${i}.name`} label="Option" placeholder="Color" className="flex-1" />
              ) : (
                <OptionLine index={i} />
              )}
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? open.filter((key) => key !== option.key) : [...open, option.key])}
                className={cn(panelLink, isOpen && "-mt-1.75")}
              >
                {isOpen ? "Done" : "Change"}
                <span className="sr-only"> with option {i + 1}</span>
              </button>
            </div>
            {isOpen && (
              <OptionValues
                option={i}
                onAsk={ask}
                onRemove={() =>
                  ask(
                    getValues(`options.${i}.name`) || "this option",
                    getValues("options").filter((_, j) => j !== i),
                    () => remove(i),
                  )
                }
              />
            )}
          </div>
        );
      })}
      <RemovalDialog removal={removal} onClose={() => setRemoval(null)} />
    </FormSection>
  );
}

// An option as it reads while nobody is changing it: its name and its values
function OptionLine({ index }: { index: number }) {
  const option = useWatch<ProductValues, `options.${number}`>({ name: `options.${index}` });
  return (
    <div className="flex min-w-0 flex-1 gap-2">
      <p className="w-21 shrink-0 py-1 font-medium [overflow-wrap:anywhere]">{option.name || "Unnamed"}</p>
      <div className="flex min-w-0 flex-wrap gap-2">
        {option.values.map((value) => (
          <span key={value.key} className="inline-flex min-h-8 items-center gap-1.75 rounded-2xl bg-muted px-3 py-1 text-[14.5px] [overflow-wrap:anywhere]">
            {value.swatch && <Swatch color={value.swatch} className="size-3.25" />}
            {value.name || "Unnamed"}
          </span>
        ))}
      </div>
    </div>
  );
}

type ValuesProps = { option: number; onAsk: (name: string, left: Options, take: () => void) => void; onRemove: () => void };

function OptionValues({ option, onAsk, onRemove }: ValuesProps) {
  const { control, getValues } = useFormContext<ProductValues>();
  const { fields, append, move, remove } = useFieldArray({ control, name: `options.${option}.values` });
  const updateRows = useUpdateRows();

  return (
    <div className="grid gap-3">
      <p className="text-sm font-semibold">Values</p>
      <ol className="grid gap-3 @lg:gap-2">
        {fields.map((value, i) => {
          const label = `value ${i + 1} of option ${option + 1}`;
          return (
            <li key={value.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 @lg:grid-cols-[minmax(0,1fr)_10.5rem_auto]">
              <TextField
                name={`options.${option}.values.${i}.name`}
                label={`Name of ${label}`}
                labelClassName="sr-only"
                placeholder="Oat"
                className="@max-lg:col-span-2"
              />
              <FormField
                control={control}
                name={`options.${option}.values.${i}.swatch`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="sr-only">Color of {label}, optional</FormLabel>
                    <FormControl>
                      <ColorInput {...field} pickerLabel={`Pick a color for ${label}`} fallback="#cccccc" placeholder="No color" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex pt-0.75">
                <MoveButtons
                  label={label}
                  index={i}
                  count={fields.length}
                  onMove={(from, to) => {
                    move(from, to);
                    updateRows();
                  }}
                />
                <RemoveButton
                  label={label}
                  // An option without values has nothing to sell; the whole option can go instead
                  disabled={fields.length === 1}
                  onRemove={() =>
                    onAsk(
                      getValues(`options.${option}.values.${i}.name`) || "this value",
                      getValues("options").map((o, j) => (j === option ? { ...o, values: o.values.filter((_, k) => k !== i) } : o)),
                      () => remove(i),
                    )
                  }
                />
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            const value = newValue();
            append(value);
            updateRows((keys) => keys.includes(value.key));
          }}
        >
          <Plus aria-hidden />
          Add a value<span className="sr-only"> to option {option + 1}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={(event) => {
            focusSection(event.currentTarget);
            onRemove();
          }}
        >
          Remove this option
        </Button>
      </div>
    </div>
  );
}

// Which stock goes with an option or a value, before it does
function RemovalDialog({ removal, onClose }: { removal: Removal | null; onClose: () => void }) {
  // Kept while the dialog fades out
  const [shown, setShown] = useState(removal);
  if (removal && removal !== shown) setShown(removal);
  if (!shown) return null;

  const { name, lost, options, remove } = shown;
  const stocked = lost.filter((row) => Number(row.stock) > 0);
  const stock = stocked.reduce((sum, row) => sum + Number(row.stock), 0);

  return (
    <AlertDialog open={removal !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="[overflow-wrap:anywhere]">Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {plural(lost.length, "variant")} {lost.length === 1 ? "goes" : "go"} with it,{" "}
            {stock > 0 ? `and the ${stock.toLocaleString("en-US")} in stock:` : "with nothing in stock."}
            {stock === 0 && " The store changes once you save."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {stock > 0 && (
          <>
            {/* In reach of the keyboard, since a long list scrolls */}
            <ul tabIndex={0} aria-label="Stock that goes" className="max-h-52 divide-y overflow-y-auto rounded-lg border">
              {stocked.map((row) => (
                <li key={Object.values(row.values).join()} className="flex justify-between gap-4 px-3 py-2">
                  <span className="[overflow-wrap:anywhere]">{rowName(row, options)}</span>
                  <span className="font-medium tabular-nums">{Number(row.stock).toLocaleString("en-US")}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">The store changes once you save.</p>
          </>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={remove}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
