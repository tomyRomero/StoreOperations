"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormActions } from "@/components/admin/FormActions";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { FormSection } from "@/components/admin/FormSection";
import { PriceInput } from "@/components/admin/PriceInput";
import { useSave } from "@/components/admin/use-save";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { api } from "@/lib/api/browser";
import type { AdminSettings } from "@/lib/api/types";
import { dispatchTime, returnsSummary, shippingSummary } from "@/lib/format";
import { dollarsText, parseDollars } from "@/lib/money";
import { text } from "@/lib/validation/fields";
import * as z from "@/lib/validation/zod";

// Where the store's days start and end: the dashboard's days and the dates on order pages
const timeZones: [string, string][] = [
  ["America/New_York", "Eastern (New York)"],
  ["America/Chicago", "Central (Chicago)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Phoenix", "Arizona (Phoenix)"],
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
  ["America/Anchorage", "Alaska (Anchorage)"],
  ["Pacific/Honolulu", "Hawaii (Honolulu)"],
  ["America/Puerto_Rico", "Atlantic (Puerto Rico, Virgin Islands)"],
];

const returnPolicies = [
  ["no_returns", "No returns"],
  ["exchanges", "Exchanges only"],
  ["refunds", "Refunds"],
] as const;

const dollars = (max: number, message: string) =>
  z.string().refine((amount) => {
    const cents = parseDollars(amount);
    return cents !== null && cents <= max;
  }, message);

const FormSchema = z.object({
  supportEmail: z.union([z.literal(""), z.string().trim().email("Enter an email address").max(256, "Use at most 256 characters")]),
  shippingFlatRate: dollars(100_000, "Enter an amount up to $1,000, like 10.00"),
  freeShippingThreshold: z.union([z.literal(""), dollars(10_000_000, "Enter an amount up to $100,000, or leave it empty")])
    .refine((amount) => amount === "" || parseDollars(amount)! >= 1, "Enter an amount, or leave it empty"),
  dispatchDays: z.string().trim().refine((days) => days === "" || (/^\d{1,2}$/.test(days) && Number(days) <= 30), "Enter a number of days up to 30, or leave it empty"),
  returnPolicy: z.enum(["no_returns", "exchanges", "refunds"]),
  returnWindowDays: z.string(),
  returnPolicyNote: text(500),
  lowStockThreshold: z.string().regex(/^\d{1,4}$/, "Enter a whole number").refine((t) => Number(t) <= 1000, "Use at most 1000"),
  emailCustomerOnStatusUpdateByDefault: z.boolean(),
  guestCheckout: z.boolean(),
  timeZoneId: z.string().min(1, "Choose a time zone"),
}).refine(
  (v) => v.returnPolicy === "no_returns" || (/^\d{1,3}$/.test(v.returnWindowDays) && Number(v.returnWindowDays) >= 1 && Number(v.returnWindowDays) <= 365),
  { path: ["returnWindowDays"], message: "Enter a number of days from 1 to 365" },
);

type Values = z.infer<typeof FormSchema>;

// The fields the API names in cents, as the form's dollar fields
const formFieldFor: Record<string, keyof Values> = {
  shippingFlatRateCents: "shippingFlatRate",
  freeShippingThresholdCents: "freeShippingThreshold",
};

// The store's policies, saved together with the version they were opened at, so two admins can't
// overwrite each other's changes. The name, look and words are edited in Theme and brand.
export function StoreSettingsForm({ settings }: { settings: AdminSettings }) {
  const form = useForm<Values>({
    resolver: zodResolver(FormSchema),
    shouldFocusError: false,
    defaultValues: {
      supportEmail: settings.supportEmail ?? "",
      shippingFlatRate: dollarsText(settings.shippingFlatRateCents),
      freeShippingThreshold: settings.freeShippingThresholdCents === null ? "" : dollarsText(settings.freeShippingThresholdCents),
      dispatchDays: settings.dispatchDays === null ? "" : String(settings.dispatchDays),
      returnPolicy: settings.returnPolicy,
      returnWindowDays: settings.returnWindowDays === null ? "" : String(settings.returnWindowDays),
      returnPolicyNote: settings.returnPolicyNote ?? "",
      lowStockThreshold: String(settings.lowStockThreshold),
      emailCustomerOnStatusUpdateByDefault: settings.emailCustomerOnStatusUpdateByDefault,
      guestCheckout: settings.guestCheckout,
      timeZoneId: settings.timeZoneId,
    },
  });

  const returnsAllowed = useWatch({ control: form.control, name: "returnPolicy" }) !== "no_returns";
  // What customers will read, worked out from the fields as they're typed
  const [flatRate, freeFrom, dispatchDays, policy, windowDays] = useWatch({
    control: form.control,
    name: ["shippingFlatRate", "freeShippingThreshold", "dispatchDays", "returnPolicy", "returnWindowDays"],
  });
  const flatCents = parseDollars(flatRate);
  const freeCents = freeFrom ? parseDollars(freeFrom) : null;
  const shippingPreview = flatCents !== null && (freeFrom === "" || freeCents !== null)
    ? shippingSummary({ shippingFlatRateCents: flatCents, freeShippingThresholdCents: freeCents })
    : null;
  const dispatchPreview = /^\d{1,2}$/.test(dispatchDays.trim()) ? `Orders leave ${dispatchTime(Number(dispatchDays))}` : null;
  const returnsPreview = returnsSummary({ returnPolicy: policy, returnWindowDays: Number(windowDays) || null });
  const zones = timeZones.some(([id]) => id === settings.timeZoneId) ? timeZones : [...timeZones, [settings.timeZoneId, settings.timeZoneId] as [string, string]];

  const { save, settling, refusal } = useSave(form, {
    what: "These settings",
    send: (values) =>
      api.PUT("/api/admin/settings", {
        body: {
          supportEmail: values.supportEmail || null,
          shippingFlatRateCents: parseDollars(values.shippingFlatRate)!,
          freeShippingThresholdCents: values.freeShippingThreshold ? parseDollars(values.freeShippingThreshold) : null,
          dispatchDays: values.dispatchDays === "" ? null : Number(values.dispatchDays),
          returnPolicy: values.returnPolicy,
          returnWindowDays: values.returnPolicy === "no_returns" ? null : Number(values.returnWindowDays),
          returnPolicyNote: values.returnPolicyNote || null,
          lowStockThreshold: Number(values.lowStockThreshold),
          emailCustomerOnStatusUpdateByDefault: values.emailCustomerOnStatusUpdateByDefault,
          guestCheckout: values.guestCheckout,
          timeZoneId: values.timeZoneId,
          rowVersion: settings.rowVersion,
        },
      }),
    fieldFor: (field) => formFieldFor[field] ?? field,
    saved: () => ({ title: "Settings saved", description: "The store, checkout and emails use them straight away." }),
  });

  const preview = (...texts: (string | null)[]) => {
    const said = texts.filter(Boolean).join(". ");
    return said && <p className="text-muted-foreground">Shoppers read: {said}.</p>;
  };

  return (
    <Form {...form}>
      <form id="settings-form" method="post" className="grid gap-4.5 phone:gap-3.5" onSubmit={save} noValidate>
        <FormRefusal refusal={refusal} />
        <div className="grid grid-cols-2 items-start gap-4.5 max-[1180px]:grid-cols-1 phone:gap-3.5">
          <div className="grid gap-4.5 phone:gap-3.5">
            <FormSection title="Shipping">
              <div className="grid items-start gap-4 @lg:grid-cols-2">
                <FormField
                  control={form.control}
                  name="shippingFlatRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Flat rate per order</FormLabel>
                      <FormControl>
                        <PriceInput {...field} />
                      </FormControl>
                      <FormDescription>0 makes shipping free on every order.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="freeShippingThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Free shipping from (optional)</FormLabel>
                      <FormControl>
                        <PriceInput {...field} />
                      </FormControl>
                      <FormDescription>Leave it empty to always charge.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="dispatchDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Days until an order leaves (optional)</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" className="max-w-40" {...field} />
                    </FormControl>
                    <FormDescription>0 means the same day. Empty says nothing.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {preview(shippingPreview, dispatchPreview)}
            </FormSection>
            <FormSection title="Returns">
              <div className="grid items-start gap-4 @lg:grid-cols-2">
                <FormField
                  control={form.control}
                  name="returnPolicy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Policy</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {returnPolicies.map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {returnsAllowed && (
                  <FormField
                    control={form.control}
                    name="returnWindowDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Days to return after delivery</FormLabel>
                        <FormControl>
                          <Input inputMode="numeric" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
              <FormField
                control={form.control}
                name="returnPolicyNote"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note for customers (optional)</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {preview(returnsPreview)}
            </FormSection>
          </div>
          <div className="grid gap-4.5 phone:gap-3.5">
            <FormSection title="Store">
              <FormField
                control={form.control}
                name="supportEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Support email (optional)</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormDescription>Without it, the contact form is closed.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="timeZoneId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Time zone</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {zones.map(([id, label]) => (
                          <SelectItem key={id} value={id}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>
            <FormSection title="Orders and stock">
              <FormField
                control={form.control}
                name="lowStockThreshold"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Low stock at</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="guestCheckout"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 border-t pt-4">
                    <FormLabel>Let shoppers check out without an account</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="emailCustomerOnStatusUpdateByDefault"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 border-t pt-4">
                    <FormLabel>Email customers when their order&apos;s status changes</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </FormSection>
          </div>
        </div>
        <FormActions form="settings-form" settling={settling} />
      </form>
    </Form>
  );
}
