"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { Check, Plus } from "lucide-react";
import { ColorInput } from "@/components/admin/ColorInput";
import { focusSection, MoveButtons } from "@/components/admin/EntryButtons";
import { FormActions } from "@/components/admin/FormActions";
import { FormRefusal } from "@/components/admin/FormRefusal";
import { ImagePicker, ImageUpload, Uploading } from "@/components/admin/ImageUpload";
import { NativeSelect } from "@/components/admin/NativeSelect";
import { panelLink } from "@/components/admin/Panel";
import { PriceInput } from "@/components/admin/PriceInput";
import { Segments } from "@/components/admin/Segments";
import { useSave } from "@/components/admin/use-save";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/browser";
import type { AdminStorefront, StoreThemeName } from "@/lib/api/types";
import { isHexColor } from "@/lib/brand-colors";
import { homeSectionLabels } from "@/lib/storefront";
import { encodeDraft } from "@/lib/storefront-draft";
import { storeThemes } from "@/lib/themes";
import { useTheme } from "@/lib/use-theme";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/Logo";
import { SwatchButton, ThemePicture } from "./EditorControls";
import { FormSchema, formFieldFor, heroPhotos, initialValues, showsUnderPrice, socialFields, swatches, toDraft, toRequest, type Values } from "./storefront-form";
import { StorefrontPreview } from "./StorefrontPreview";

type Props = {
  storefront: AdminStorefront;
  // One to preview its page with; a store without products has none
  productId: number | null;
};

// Theme and brand. The preview beside the form is the real storefront with the unsaved values, so
// every change can be seen before it's published.
export function StorefrontEditor({ storefront, productId }: Props) {
  const defaults = useMemo(() => initialValues(storefront), [storefront]);
  const form = useForm<Values>({ resolver: zodResolver(FormSchema), defaultValues: defaults, shouldFocusError: false });
  const values = useWatch({ control: form.control }) as Values;
  // As the console is, until the admin picks the other one
  const { theme: consoleMode } = useTheme();
  const [pickedMode, setMode] = useState<"light" | "dark" | null>(null);
  const mode = pickedMode ?? consoleMode ?? "light";
  const [page, setPage] = useState("/");
  // A phone shows the form or the preview
  const [view, setView] = useState<"form" | "preview">("form");
  const [pickedDevice, setDevice] = useState<"desktop" | "phone" | null>(null);
  const device = pickedDevice ?? (view === "preview" ? "phone" : "desktop");

  // Whether any of these fields differs from the published store
  const changed = (keys: (keyof Values)[]) => keys.some((key) => JSON.stringify(values[key]) !== JSON.stringify(defaults[key]));
  const unpublished = changed(Object.keys(defaults) as (keyof Values)[]);

  // Typing settles for a moment before the preview reloads
  const draft = toDraft(values, mode);
  const address = `${page}?draft=${encodeDraft(page === "/about" ? draft : { ...draft, aboutText: null })}`;
  const [previewSrc, setPreviewSrc] = useState(address);
  useEffect(() => {
    const timer = setTimeout(() => setPreviewSrc(address), 450);
    return () => clearTimeout(timer);
  }, [address]);

  const { save, settling, refusal } = useSave(form, {
    what: "The store's look",
    send: (v) => api.PUT("/api/admin/storefront", { body: toRequest(v, storefront.rowVersion) }),
    onRefused: () => setView("form"),
    fieldFor: (field) => formFieldFor[field] ?? field,
    saved: () => ({ title: "Published to the store", description: "Shoppers see the changes on their next page." }),
  });

  const sections = values.sections ?? defaults.sections;
  const move = (from: number, to: number) => {
    const next = [...sections];
    [next[from], next[to]] = [next[to], next[from]];
    form.setValue("sections", next, { shouldDirty: true });
  };

  const theme = storeThemes[values.theme as StoreThemeName];
  const pages = [["/", "Home"], ["/products", "Shop"], ...(productId ? [[`/products/${productId}`, "Product"]] : []), ["/about", "About"], ["/contact", "Contact"]];

  return (
    <Form {...form}>
      <form
        id="storefront-form"
        method="post"
        onSubmit={save}
        noValidate
        data-bleed
        className="grid h-[calc(100dvh-3.875rem-var(--demo-bar))] grid-cols-[372px_minmax(0,1fr)] max-[1180px]:grid-cols-[320px_minmax(0,1fr)] max-[1000px]:grid-cols-[300px_minmax(0,1fr)] phone:flex phone:h-auto phone:flex-col"
      >
        <div className="hidden px-4 pt-4 phone:block">
          <Segments
            label="What to show"
            value={view}
            onChange={setView}
            options={[
              ["form", "Change"],
              ["preview", "Preview"],
            ]}
          />
        </div>

        {/* Positioned, or the Tab key scrolls the whole page away on its way to a hidden file input */}
        <div className={cn("@container relative grid content-start gap-6 overflow-y-auto border-r py-6 pl-9 pr-7 max-[1180px]:px-6 phone:border-0 phone:px-4 phone:pb-7 phone:pt-5", view === "preview" && "phone:hidden")}>
          <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em]">Theme and brand</h1>
          <FormRefusal refusal={refusal} />

          <Part title="Theme" unpublished={changed(["theme"])}>
            <FormField
              control={form.control}
              name="theme"
              render={({ field }) => (
                <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(storeThemes) as StoreThemeName[]).map((key) => (
                    <label
                      key={key}
                      className="relative cursor-pointer overflow-hidden rounded-xl bg-card p-1 ring-1 ring-inset ring-foreground/16 hover:ring-foreground/35 has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
                    >
                      <input type="radio" name="theme" value={key} checked={field.value === key} onChange={() => field.onChange(key)} className="absolute opacity-0" />
                      <ThemePicture theme={key} />
                      <span className="block px-2 pb-2 pt-2.25 font-medium">{storeThemes[key].label}</span>
                    </label>
                  ))}
                </div>
              )}
            />
          </Part>

          <Part title="Accent color" unpublished={changed(["accentColor"])}>
            <div className="grid grid-cols-7 gap-2.25 phone:max-w-84" role="group" aria-label="Accent color">
              <SwatchButton label={`${theme.label}'s own`} selected={!values.accentColor} onSelect={() => form.setValue("accentColor", "", { shouldDirty: true })} />
              {swatches.map(([name, hex]) => (
                <SwatchButton key={hex} label={name} hex={hex} selected={values.accentColor.toUpperCase() === hex} onSelect={() => form.setValue("accentColor", hex, { shouldDirty: true })} />
              ))}
            </div>
            <FormField
              control={form.control}
              name="accentColor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Any color</FormLabel>
                  <FormControl>
                    <ColorInput {...field} pickerLabel="Pick a color" fallback="#5b3fd9" placeholder={`${theme.label}'s own`} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {(!values.accentColor || isHexColor(values.accentColor)) && (
              <p className="flex gap-1.75 text-[14.5px] text-success">
                <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                Easy to read in light and dark
              </p>
            )}
          </Part>

          <Part title="Logo and name" unpublished={changed(["logo", "storeName", "tagline", "description"])}>
            <FormField
              control={form.control}
              name="logo"
              render={({ field, fieldState }) => (
                <FormItem>
                  <ImageUpload
                    imageUrl={field.value?.url ?? null}
                    label="Logo"
                    help="A square mark works best."
                    frameClassName="size-20"
                    empty={<LogoMark logoUrl={null} className="size-10" />}
                    invalid={fieldState.invalid}
                    onUploaded={(key, url) => {
                      field.onChange({ key, url });
                      form.clearErrors("logo");
                    }}
                    onError={(message) => form.setError("logo", { message })}
                  >
                    {field.value && (
                      <button type="button" onClick={(event) => remove(event, field)} className={panelLink}>
                        Use the theme&apos;s
                      </button>
                    )}
                  </ImageUpload>
                  <FormMessage />
                </FormItem>
              )}
            />
            <TextField form={form} name="storeName" label="Store name" />
            <TextField form={form} name="tagline" label="Tagline (optional)" description="The About page's headline." />
            <TextField form={form} name="description" label="Description (optional)" description="On the About page and in search engines." multiline />
          </Part>

          <Part title="Home page words" unpublished={changed(["heroHeadline", "heroHighlight", "heroText", "heroButtonLabel"])}>
            <TextField form={form} name="heroHeadline" label="Headline (optional)" placeholder={values.storeName} />
            <TextField form={form} name="heroHighlight" label="Second line (optional)" />
            <TextField form={form} name="heroText" label="Line under it (optional)" multiline />
            <TextField form={form} name="heroButtonLabel" label="Button (optional)" placeholder={`Shop all ${values.productNounPlural || "products"}`} />
          </Part>

          <Part title="Home page photo" unpublished={changed(heroPhotos.map(([name]) => name))}>
            <p className="text-sm text-muted-foreground">
              2592 by 1350 for computers, 1080 by 990 for phones.
            </p>
            <div className="grid grid-cols-2 items-start gap-x-2.5 gap-y-4">
              {heroPhotos.map(([name, label]) => (
                <HeroPhotoField key={name} form={form} name={name} label={label} />
              ))}
            </div>
          </Part>

          <Part title="Home page rows" unpublished={changed(["sections", "underPrice"])}>
            <ul aria-label="Rows under the headline" className="divide-y rounded-lg border bg-card">
              {sections.map((section, i) => (
                <li key={section.key} className="flex items-center gap-3 py-1 pl-3 pr-1">
                  <Switch
                    checked={section.on}
                    aria-label={`Show ${homeSectionLabels[section.key]}`}
                    onCheckedChange={(on) =>
                      form.setValue(
                        "sections",
                        sections.map((s) => (s.key === section.key ? { ...s, on } : s)),
                        { shouldDirty: true },
                      )
                    }
                  />
                  <span className={cn("min-w-0 flex-1", !section.on && "text-muted-foreground")}>{homeSectionLabels[section.key]}</span>
                  <span className="flex">
                    <MoveButtons label={homeSectionLabels[section.key]} index={i} count={sections.length} onMove={move} />
                  </span>
                </li>
              ))}
            </ul>
            {showsUnderPrice(sections) && (
              <FormField
                control={form.control}
                name="underPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount for &quot;{homeSectionLabels.under_price}&quot;</FormLabel>
                    <FormControl>
                      <PriceInput {...field} />
                    </FormControl>
                    <FormDescription>Without an amount the row isn&apos;t there.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </Part>

          <Part title="What you sell" unpublished={changed(["productNoun", "productNounPlural"])}>
            <div className="grid grid-cols-2 gap-3">
              <TextField form={form} name="productNoun" label="One" />
              <TextField form={form} name="productNounPlural" label="Many" />
            </div>
          </Part>

          <Part title="About and Contact" unpublished={changed(["aboutText", "contactPhone", "contactAddress", ...socialFields.map(([name]) => name)])}>
            <TextField form={form} name="aboutText" label="Your story (optional)" description="A blank line starts a new paragraph." multiline rows={6} />
            <TextField form={form} name="contactPhone" label="Phone (optional)" />
            <TextField form={form} name="contactAddress" label="Address (optional)" multiline />
            {socialFields.map(([name, label]) => (
              <TextField key={name} form={form} name={name} label={label} placeholder="https://" />
            ))}
          </Part>
        </div>

        <section
          aria-labelledby="preview-heading"
          className={cn("flex min-h-0 min-w-0 flex-col bg-muted phone:mt-4 phone:h-[calc(100dvh-13.5rem)]", view === "form" && "phone:hidden")}
        >
          <h2 id="preview-heading" className="sr-only">
            Preview
          </h2>
          <div className="flex flex-wrap items-center gap-2.5 px-6 py-3 phone:px-4">
            <p role="status" className={cn("mr-auto text-[14.5px]", unpublished ? "font-medium text-warning" : "text-muted-foreground")}>
              {unpublished ? "Shoppers see this once you publish it" : "This is what shoppers see"}
            </p>
            <NativeSelect aria-label="Page to preview" value={page} onChange={(event) => setPage(event.target.value)} className="h-9.5 w-auto phone:h-11 phone:w-full" frameClassName="phone:w-full">
              {pages.map(([path, label]) => (
                <option key={path} value={path}>
                  {label}
                </option>
              ))}
            </NativeSelect>
            <Segments
              label="Light or dark"
              value={mode}
              onChange={setMode}
              className="bg-foreground/7 phone:flex-1"
              options={[
                ["light", "Light"],
                ["dark", "Dark"],
              ]}
            />
            <Segments
              label="Preview size"
              value={device}
              onChange={setDevice}
              className="bg-foreground/7 phone:flex-1"
              options={[
                ["desktop", "Desktop"],
                ["phone", "Phone"],
              ]}
            />
          </div>
          <div className="flex min-h-0 flex-1 px-6 phone:px-4">
            <StorefrontPreview src={previewSrc} device={device} />
          </div>
        </section>

        <FormActions form="storefront-form" save="Publish" saved="Published" settling={settling} />
      </form>
    </Form>
  );
}

// A part of the form, which says so while something in it isn't in the store yet. It can take focus for focusSection.
function Part({ title, unpublished, children }: { title: string; unpublished: boolean; children: React.ReactNode }) {
  return (
    <fieldset data-form-section tabIndex={-1} className="grid min-w-0 gap-4 outline-none">
      <legend className="mb-2.5 w-full">
        <span className="flex items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">{title}</span>
          {unpublished && <span className="text-sm font-medium text-warning">Not published</span>}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}

// The button goes with the image
function remove(event: React.MouseEvent<HTMLElement>, field: { onChange: (image: null) => void }) {
  focusSection(event.currentTarget);
  field.onChange(null);
}

type FieldProps = { form: ReturnType<typeof useForm<Values>> };

// One of the home page's photos, in the shape it's shown in
function HeroPhotoField({ form, name, label }: FieldProps & { name: (typeof heroPhotos)[number][0]; label: string }) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem className="gap-1.5">
          <ImagePicker
            label={`${label} photo: ${field.value ? "replace image" : "choose image"}`}
            invalid={fieldState.invalid}
            className={cn(
              "relative grid place-items-center overflow-hidden rounded-lg bg-card text-muted-foreground hover:text-foreground",
              name.includes("Tall") ? "aspect-[1080/990]" : "aspect-[2592/1350]",
              field.value ? "border" : "border border-dashed border-foreground/30"
            )}
            onUploaded={(key, url) => {
              field.onChange({ key, url });
              form.clearErrors(name);
            }}
            onError={(message) => form.setError(name, { message })}
          >
            {(uploading) => (
              <>
                {field.value ? <Image src={field.value.url} alt="" fill sizes="180px" className="object-cover" /> : <Plus className="size-5" aria-hidden />}
                {uploading && <Uploading />}
              </>
            )}
          </ImagePicker>
          <span className="flex min-h-7 items-center justify-between gap-2 text-sm">
            <span className="font-medium">{label}</span>
            {field.value && (
              <button type="button" onClick={(event) => remove(event, field)} className={cn(panelLink, "text-sm phone:py-3")}>
                Remove<span className="sr-only"> the {label.toLowerCase()} photo</span>
              </button>
            )}
          </span>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

type TextFieldProps = FieldProps & {
  name: "storeName" | "tagline" | "description" | "productNoun" | "productNounPlural" | "heroHeadline" | "heroHighlight" | "heroText" | "heroButtonLabel" | "aboutText" | "contactPhone" | "contactAddress" | (typeof socialFields)[number][0];
  label: string;
  description?: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
};

function TextField({ form, name, label, description, placeholder, multiline, rows = 3 }: TextFieldProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>{multiline ? <Textarea rows={rows} placeholder={placeholder} {...field} /> : <Input placeholder={placeholder} {...field} />}</FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
