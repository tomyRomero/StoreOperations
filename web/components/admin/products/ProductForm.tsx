"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FormActions } from "@/components/admin/FormActions";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { FormSection } from "@/components/admin/FormSection";
import { useSave } from "@/components/admin/use-save";
import { StoreLink } from "@/components/shared/StoreLink";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/browser";
import type { AdminCategory, AdminProduct } from "@/lib/api/types";
import { ArchiveButton } from "./ArchiveButton";
import { FactFields } from "./FactFields";
import { OptionFields } from "./OptionFields";
import { PhotoFields } from "./PhotoFields";
import { PriceFields } from "./PriceFields";
import { askedFacts, factsFor, formFieldFor, FormSchema, initialValues, toRequest, type ProductValues } from "./product-form";
import { StorePreview } from "./StorePreview";
import { TextField } from "./TextField";
import { VariantFields } from "./VariantFields";

type Props = {
  // Null while it's being added
  product: AdminProduct | null;
  categories: AdminCategory[];
  lowStockThreshold: number;
};

// Adds a product, or edits one. An edit is saved with the versions it was opened at, so a sale or
// another admin's change in between isn't overwritten.
export function ProductForm({ product, categories, lowStockThreshold }: Props) {
  const { isDemo } = useStoreBrand();
  const archived = Boolean(product?.archivedAtUtc);
  const form = useForm<ProductValues>({ resolver: zodResolver(FormSchema), defaultValues: initialValues(product, categories), shouldFocusError: false });

  const { save, settling, refusal } = useSave(form, {
    what: "This product",
    send: (values) => {
      const body = toRequest(values);
      return product
        ? api.PUT("/api/admin/products/{id}", { params: { path: { id: product.id } }, body: { ...body, rowVersion: product.rowVersion } })
        : api.POST("/api/admin/products", { body });
    },
    fieldFor: formFieldFor,
    saved: ({ id, name }) => (product ? { title: "Product saved" } : { title: `${name} added to the store`, goTo: `/admin/products/${id}` }),
  });

  return (
    <Form {...form}>
      <AdminPageHeader
        back={{ href: "/admin/products", label: "Products" }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {product?.name ?? "Add a product"}
            {archived && <Badge variant="neutral">Archived</Badge>}
          </span>
        }
        description={product ? `In ${product.categoryName}, ${product.soldIn30Days.toLocaleString("en-US")} sold in 30 days` : "It goes into the store as soon as it's added."}
        actions={
          product && (
            <>
              <ArchiveButton product={product} />
              {!archived && (
                <Button asChild variant="outline">
                  <StoreLink href={`/products/${product.id}`} target="_blank">
                    See it in the store
                    {!isDemo && (
                      <>
                        <ExternalLink aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </>
                    )}
                  </StoreLink>
                </Button>
              )}
            </>
          )
        }
      />
      <form id="product-form" method="post" className="grid gap-4.5 phone:gap-3.5" onSubmit={save} noValidate>
        {archived && <p className="rounded-lg bg-warning-subtle px-4 py-3 text-warning">This product is archived, so it isn&apos;t in the store. Restore it to change it.</p>}
        <FormRefusal refusal={refusal} />
        {/* Where there's room for one column, the price comes before the rows it belongs to */}
        <fieldset
          disabled={archived}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_336px] items-start gap-4.5 disabled:opacity-70 max-[1180px]:grid-cols-[minmax(0,1fr)_300px] max-[1000px]:flex max-[1000px]:flex-col max-[1000px]:items-stretch phone:gap-3.5"
        >
          <div className="grid gap-4.5 max-[1000px]:contents">
            <PhotoFields />
            <FormSection title="Details">
              <TextField name="name" label="Name" />
              <TextField name="summary" label="Short line (optional)" />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea rows={5} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <Select
                      value={field.value}
                      disabled={archived}
                      onValueChange={(id) => {
                        field.onChange(id);
                        form.setValue("facts", factsFor(askedFacts(categories, id), form.getValues("facts")));
                        form.clearErrors("facts");
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose a department" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={String(category.id)}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {categories.length === 0 && (
                      <FormDescription>
                        There are no departments yet.{" "}
                        <Link className="font-medium text-accent underline-offset-3 hover:underline" href="/admin/categories/new">
                          Add one
                        </Link>{" "}
                        first.
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>
            <OptionFields />
            <VariantFields lowStockThreshold={lowStockThreshold} className="max-[1000px]:order-2" />
            <FactFields className="max-[1000px]:order-2" />
          </div>
          <div className="grid gap-4.5 max-[1000px]:contents">
            <PriceFields className="max-[1000px]:order-1" />
            <StorePreview id={product?.id ?? 0} lowStockThreshold={lowStockThreshold} className="max-[1000px]:order-3" />
          </div>
        </fieldset>
        <FormActions form="product-form" {...(!product && { isNew: true, save: "Add product" })} disabled={archived} settling={settling} />
      </form>
    </Form>
  );
}
