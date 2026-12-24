"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { useFieldArray, useFormContext, useFormState, useWatch } from "react-hook-form";
import { focusSection, RemoveButton } from "@/components/admin/EntryButtons";
import { FormError } from "@/components/admin/FormError";
import { FormSection } from "@/components/admin/FormSection";
import { NativeSelect } from "@/components/admin/NativeSelect";
import { panelLink } from "@/components/admin/Panel";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { formatMoneyBrief, parseDollars } from "@/lib/money";
import { cn } from "@/lib/utils";
import { rowsFor } from "@/lib/variant-rows";
import { ownPhoto, photoName, rowName, type ProductValues } from "./product-form";
import { TextField } from "./TextField";

// A line of fields for each row where there's room for all of it. Where there isn't, a line that sums the row up and
// opens for its fields. On sale the line is longer.
const layouts = {
  regular: {
    space: "@xl:py-3 @xl:last:pb-0",
    row: "@xl:grid-cols-[minmax(0,1fr)_7rem_4.5rem_6rem_6.5rem_2.25rem]",
    head: "@xl:grid",
    name: "@xl:flex",
    summary: "@xl:hidden",
    closed: "@max-xl:hidden",
    label: "@xl:sr-only",
    input: "@xl:px-2.5",
    photo: "",
    remove: "@max-xl:w-auto @max-xl:px-2.5",
  },
  sale: {
    space: "@2xl:py-3 @2xl:last:pb-0",
    row: "@2xl:grid-cols-[minmax(0,1fr)_7rem_7rem_4rem_5.25rem_6.5rem_2.25rem]",
    head: "@2xl:grid",
    name: "@2xl:flex",
    summary: "@2xl:hidden",
    closed: "@max-2xl:hidden",
    label: "@2xl:sr-only",
    input: "@2xl:px-2.5",
    // The names need its room until there's more
    photo: "@2xl:@max-[46rem]:hidden",
    remove: "@max-2xl:w-auto @max-2xl:px-2.5",
  },
};

// Brings the rows in line with the options after one was added, moved or removed. `comes` is rowsFor's.
export function useUpdateRows() {
  const { clearErrors, getValues, setValue } = useFormContext<ProductValues>();

  return (comes?: (values: string[]) => boolean) => {
    setValue("variants", rowsFor(getValues("options"), getValues("variants"), comes), { shouldDirty: true });
    // Errors go by a row's place, and the rows have moved
    clearErrors("variants");
  };
}

// A row for each combination of the options that's sold
export function VariantFields({ lowStockThreshold, className }: { lowStockThreshold: number; className?: string }) {
  const { control } = useFormContext<ProductValues>();
  const updateRows = useUpdateRows();
  const { fields, remove } = useFieldArray({ control, name: "variants" });
  const [options, onSale] = useWatch({ control, name: ["options", "onSale"] });
  if (options.length === 0) return null;

  const missing = options.reduce((count, option) => count * option.values.length, 1) - fields.length;
  const layout = layouts[onSale ? "sale" : "regular"];

  return (
    <FormSection
      title="Variants"
      className={className}
      fieldsClassName="gap-3"
      aside={
        missing > 0 && (
          <button
            type="button"
            className={panelLink}
            onClick={(event) => {
              const section = event.currentTarget.closest("section")?.querySelector<HTMLElement>("[data-form-section]");
              updateRows(() => true);
              section?.focus({ preventScroll: true });
            }}
          >
            Put back {missing} missing
          </button>
        )
      }
    >
      <div>
        {/* Each field has its own label too, which a screen reader hears and a phone shows */}
        <div aria-hidden className={cn("hidden gap-2 border-b pb-2 text-sm text-muted-foreground", layout.row, layout.head)}>
          <span>Variant</span>
          <span>Price</span>
          {onSale && <span>Regular</span>}
          <span>In stock</span>
          <span>Code</span>
          <span>Photo</span>
        </div>
        <ul className="divide-y">
          {fields.map((row, i) => (
            <Row key={row.id} index={i} name={rowName(row, options)} onSale={onSale} lowStockThreshold={lowStockThreshold} onRemove={fields.length > 1 ? () => remove(i) : undefined} />
          ))}
        </ul>
      </div>
      <FormError name="variants" />
    </FormSection>
  );
}

type RowProps = {
  index: number;
  name: string;
  onSale: boolean;
  lowStockThreshold: number;
  // The last row stays: a product has at least one
  onRemove?: () => void;
};

function Row({ index, name, onSale, lowStockThreshold, onRemove }: RowProps) {
  const { control } = useFormContext<ProductValues>();
  const { errors } = useFormState({ control });
  const [open, setOpen] = useState(false);
  // A fault has to be seen, and stays in sight while it's put right
  if (errors.variants?.[index] && !open) setOpen(true);

  const photos = useWatch({ control, name: "photos" });
  const [imageKey, price, sale, stock] = useWatch({
    control,
    name: [`variants.${index}.imageKey`, `variants.${index}.price`, `variants.${index}.sale`, `variants.${index}.stock`],
  });
  const own = ownPhoto(imageKey, photos);
  const shown = photos.find((photo) => photo.imageKey === own) ?? photos[0];
  const layout = layouts[onSale ? "sale" : "regular"];
  const cents = parseDollars((onSale && sale) || price);
  const field = open ? undefined : layout.closed;
  const tone = stock === "0" ? "text-destructive" : stock && Number(stock) <= lowStockThreshold && "text-warning";

  const label = (text: string) => (
    <>
      {text}
      <span className="sr-only"> of {name}</span>
    </>
  );
  const title = (
    <>
      {shown && <Image src={shown.imageUrl} alt="" width={32} height={32} className={cn("aspect-square shrink-0 rounded-md bg-muted object-cover", layout.photo)} />}
      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
    </>
  );

  return (
    <li className={cn("grid grid-cols-2 gap-2 py-1", open && "pb-4", layout.space, layout.row)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn("col-span-2 flex min-h-11 items-center gap-2.5 text-left font-medium", layout.summary)}>
        {title}
        <span className="ml-auto shrink-0 text-sm font-normal text-muted-foreground tabular-nums">
          {cents === null ? "No price" : formatMoneyBrief(cents)}
          {stock && " · "}
          <span className={cn(tone)}>{stock === "0" ? "Sold out" : stock && `${stock} left`}</span>
        </span>
        <ChevronDown className={cn("size-4.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <p className={cn("hidden min-h-(--field-height) items-center gap-2.5 self-start font-medium", layout.name)}>{title}</p>
      {onSale && <TextField name={`variants.${index}.sale`} kind="price" label={label("Price")} labelClassName={layout.label} placeholder={price} className={field} />}
      <TextField
        name={`variants.${index}.price`}
        kind="price"
        label={label(onSale ? "Regular price" : "Price")}
        labelClassName={layout.label}
        className={field}
      />
      <TextField name={`variants.${index}.stock`} kind="number" label={label("In stock")} labelClassName={layout.label} inputClassName={cn(layout.input, tone)} className={field} />
      <TextField name={`variants.${index}.code`} label={label("Code")} labelClassName={layout.label} inputClassName={layout.input} className={field} />
      <FormField
        control={control}
        name={`variants.${index}.imageKey`}
        render={({ field: photo }) => (
          <FormItem className={field}>
            <FormLabel className={layout.label}>{label("Photo")}</FormLabel>
            <FormControl>
              <NativeSelect {...photo} value={own}>
                <option value="">None</option>
                {photos.map(({ imageKey: key }, i) => (
                  <option key={key} value={key}>
                    {photoName(i)}
                  </option>
                ))}
              </NativeSelect>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      {onRemove && (
        <RemoveButton label={name} className={cn("h-(--field-height) self-end justify-self-start", layout.remove, field)} onRemove={onRemove}>
          <span className={layout.summary}>Remove</span>
        </RemoveButton>
      )}
    </li>
  );
}
