"use client";

import { useFormContext, type FieldPathByValue } from "react-hook-form";
import { PriceInput } from "@/components/admin/PriceInput";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { ProductValues } from "./product-form";

type Props = {
  name: FieldPathByValue<ProductValues, string>;
  label: React.ReactNode;
  labelClassName?: string;
  inputClassName?: string;
  description?: React.ReactNode;
  placeholder?: string;
  // A price is typed in dollars, a stock in digits
  kind?: "text" | "price" | "number";
  className?: string;
};

// One line of the product form, with its label, help and error
export function TextField({ name, label, labelClassName, inputClassName, description, placeholder, kind = "text", className }: Props) {
  const { control } = useFormContext<ProductValues>();

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel className={labelClassName}>{label}</FormLabel>
          <FormControl>
            {kind === "price" ? (
              <PriceInput placeholder={placeholder} className={inputClassName} {...field} />
            ) : (
              <Input inputMode={kind === "number" ? "numeric" : undefined} placeholder={placeholder} className={inputClassName} {...field} />
            )}
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
