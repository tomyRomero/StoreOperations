"use client";

import { useId } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { FormSection } from "@/components/admin/FormSection";
import { PriceInput } from "@/components/admin/PriceInput";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatMoneyBrief, parseDollars, percentOff } from "@/lib/money";
import { saleCents, type ProductValues } from "./product-form";
import { TextField } from "./TextField";

// What the product costs, its deal and its stock. With options the price is every row's at once.
export function PriceFields({ className }: { className?: string }) {
  const { control, getValues, setValue, clearErrors } = useFormContext<ProductValues>();
  const [rows, onSale, options] = useWatch({ control, name: ["variants", "onSale", "options"] });
  const switchId = useId();
  const single = options.length === 0;

  const setOnSale = (on: boolean) => {
    setValue("onSale", on, { shouldDirty: true });
    clearErrors("variants");
    // Starts from today's price, to be lowered. Turned off, what was typed stays for the next time.
    if (on && getValues("variants").every((row) => !row.sale))
      getValues("variants").forEach((row, i) => setValue(`variants.${i}.sale`, row.price, { shouldDirty: true }));
  };

  return (
    <FormSection title="Price and stock" className={className}>
      <div className="grid grid-cols-2 gap-3">
        {single ? (
          <>
            {/* Each has a key, so turning the sale on doesn't carry one field's fault over to the other */}
            <TextField key={onSale ? "sale" : "price"} name={onSale ? "variants.0.sale" : "variants.0.price"} kind="price" label="Price" />
            <TextField name="variants.0.stock" kind="number" label="In stock" />
          </>
        ) : (
          <>
            <EveryPrice field={onSale ? "sale" : "price"} label="Price" />
            <div className="grid content-start gap-2">
              <p className="text-sm font-semibold leading-tight">In stock</p>
              <p className="flex h-(--field-height) items-center tabular-nums">{rows.reduce((sum, row) => sum + (Number(row.stock) || 0), 0).toLocaleString("en-US")} in all</p>
            </div>
          </>
        )}
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor={switchId} className="flex-1 cursor-pointer py-2.5 text-[15px] font-medium">
          On sale
        </Label>
        <Switch id={switchId} checked={onSale} onCheckedChange={setOnSale} />
      </div>
      {onSale && (
        <>
          {single ? <TextField key="regular" name="variants.0.price" kind="price" label="Regular price" /> : <EveryPrice field="price" label="Regular price" />}
          <Saving rows={rows} />
          <TextField name="dealDescription" label="A line about it (optional)" placeholder="Back to school" />
        </>
      )}
      {single && <TextField name="variants.0.code" label="Code (optional)" />}
    </FormSection>
  );
}

// One price for every row: shown when they all have the same, and given to all of them as it's typed
function EveryPrice({ field, label }: { field: "price" | "sale"; label: string }) {
  const { control, setValue } = useFormContext<ProductValues>();
  const { isSubmitted } = useFormState({ control });
  const rows = useWatch({ control, name: "variants" });
  const id = useId();
  const same = rows.every((row) => row[field] === rows[0][field]);
  const cents = rows.flatMap((row) => parseDollars(row[field] || row.price) ?? []);
  const [least, most] = [Math.min(...cents), Math.max(...cents)].map(formatMoneyBrief);

  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      <PriceInput
        id={id}
        aria-describedby={`${id}-help`}
        value={same ? rows[0][field] : ""}
        placeholder={same ? undefined : "Several"}
        onChange={(event) => rows.forEach((_, i) => setValue(`variants.${i}.${field}`, event.target.value, { shouldDirty: true, shouldValidate: isSubmitted }))}
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {same || cents.length === 0 ? "For every variant." : `${least === most ? least : `${least} to ${most}`}. One here replaces them all.`}
      </p>
    </div>
  );
}

// What the prices come to for a shopper
function Saving({ rows }: { rows: ProductValues["variants"] }) {
  const off = rows.flatMap((row) => {
    const cents = saleCents(row);
    return cents === null ? [] : [percentOff(cents, parseDollars(row.price)!)];
  });
  if (off.length === 0) return null;

  const most = Math.max(...off);
  return (
    <p className="-mt-2 text-sm font-medium text-sale">
      {off.every((percent) => percent === most) ? `Shoppers see ${most}% off` : `Shoppers see up to ${most}% off`}
      {off.length < rows.length && `, on ${off.length} of ${rows.length}`}
    </p>
  );
}
