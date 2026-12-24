"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { LeaveGuard } from "@/components/admin/LeaveGuard";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { AdminOrder, Carrier } from "@/lib/api/types";
import { carrierName } from "@/lib/format";
import { text } from "@/lib/validation/fields";
import * as z from "@/lib/validation/zod";
import { useOrderUpdate } from "./use-order-update";

const carriers = ["ups", "usps", "fedex", "dhl", "other"] as const satisfies Carrier[];

const FormSchema = z.object({
  carrier: z.enum(carriers).nullable(),
  trackingNumber: text(50),
  estimatedDeliveryDate: z.string(),
  note: text(300),
  emailCustomer: z.boolean(),
});

type Values = z.infer<typeof FormSchema>;

type Props = {
  order: AdminOrder;
  // Whom the order is for, by first name
  customer: string;
  // Store settings: whether customers hear about it unless the admin says otherwise
  emailByDefault: boolean;
  // Correcting an order that has already shipped: leaves the form
  onClose?: () => void;
};

// Ships an order that's packed, or corrects the shipping details of one that's on its way
export function ShippingForm({ order, customer, emailByDefault, onClose }: Props) {
  const { update, saving, refusal } = useOrderUpdate(order);
  const [withNote, setWithNote] = useState(false);
  const ships = order.status === "pending";
  const form = useForm<Values>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      carrier: order.carrier,
      trackingNumber: order.trackingNumber ?? "",
      estimatedDeliveryDate: order.estimatedDeliveryDate ?? "",
      note: "",
      emailCustomer: emailByDefault,
    },
  });

  const onSubmit = async (values: Values) => {
    const shipping = { carrier: values.carrier, trackingNumber: values.trackingNumber || null, estimatedDeliveryDate: values.estimatedDeliveryDate || null };
    const refused = await update(
      ships ? { status: "shipped", shipping, note: values.note, emailCustomer: values.emailCustomer } : { shipping },
      ships ? "Order marked as shipped" : "Shipping details saved",
      onClose,
    );
    if (!refused) form.reset(values);
    const errors = Object.entries(refused ?? {}).filter(([field]) => field in values);
    errors.forEach(([field, message], index) => form.setError(field as keyof Values, { message }, { shouldFocus: index === 0 }));
  };

  return (
    <Form {...form}>
      <form method="post" className="grid gap-3.5 px-5 pb-5 pt-1 phone:px-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FormField
          control={form.control}
          name="carrier"
          render={({ field }) => (
            <fieldset>
              <legend className="sr-only">Carrier</legend>
              <div className="grid grid-cols-5 gap-1.5">
                {carriers.map((carrier) => (
                  <label
                    key={carrier}
                    className="relative grid h-10.5 place-items-center rounded-lg border border-foreground/20 text-[14.5px] font-medium hover:bg-muted has-checked:border-accent has-checked:bg-accent-subtle has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring phone:h-11.5"
                  >
                    <input
                      type="radio"
                      name={field.name}
                      value={carrier}
                      checked={field.value === carrier}
                      onChange={() => field.onChange(carrier)}
                      ref={carrier === carriers[0] ? field.ref : undefined}
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    {carrier === "other" ? "Other" : carrierName(carrier)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        />
        <FormField
          control={form.control}
          name="trackingNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tracking number</FormLabel>
              <FormControl>
                <Input autoComplete="off" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="estimatedDeliveryDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Expected delivery</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {ships && (
          <>
            {withNote ? (
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note for {customer}</FormLabel>
                    <FormControl>
                      <Textarea rows={3} autoFocus className="min-h-21" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <button type="button" onClick={() => setWithNote(true)} className="w-fit py-1 text-[14.5px] font-medium text-accent underline-offset-3 hover:underline">
                Add a note for {customer}
              </button>
            )}
            <FormField
              control={form.control}
              name="emailCustomer"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-3">
                  <FormLabel className="[overflow-wrap:anywhere]">Email {customer} the tracking number</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </>
        )}
        <FormRefusal refusal={refusal} />
        <div className="flex gap-2 pt-0.5">
          {onClose && (
            <Button type="button" variant="outline" className="h-11.5 flex-1 text-base" onClick={onClose}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="action" loading={saving} className="h-11.5 flex-1 text-base phone:h-12.5">
            {ships ? "Mark as shipped" : "Save"}
          </Button>
        </div>
      </form>
      <LeaveGuard when={form.formState.isDirty} />
    </Form>
  );
}
