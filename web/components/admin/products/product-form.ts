import type { FieldPath } from "react-hook-form";
import type { AdminCategory, AdminProduct, Product } from "@/lib/api/types";
import { isHexColor } from "@/lib/brand-colors";
import { dollarsText, formatMoney, parsePrice } from "@/lib/money";
import { color, text, wrongColor } from "@/lib/validation/fields";
import * as z from "@/lib/validation/zod";
import { emptyRow, type VariantRow } from "@/lib/variant-rows";

// The product form's fields, and how they map to the API's product and back

export const maxPhotos = 10;
export const maxOptions = 3;
export const maxFacts = 20;
const maxVariants = 100;

// The store's filters write an option or a fact as "Color:Oat"
const plainName = text(40).regex(/^[^:]*$/, "Use a name without a colon");

const priceMessage = "Enter a price between $0.01 and $100,000, like 18.50";

export const FormSchema = z.object({
  name: text(120).min(3, "Use at least 3 characters"),
  summary: text(120),
  description: text(2000).min(3, "Use at least 3 characters"),
  categoryId: z.string().min(1, "Choose a department"),
  photos: z
    .array(
      z
        .object({ imageKey: z.string(), imageUrl: z.string(), altText: text(200), light: z.string(), isCutOut: z.boolean() })
        // A photograph doesn't show its light
        .refine(({ light, isCutOut }) => !isCutOut || color.safeParse(light).success, { path: ["light"], message: wrongColor }),
    )
    .min(1, "Add at least one photo")
    .max(maxPhotos, `Use at most ${maxPhotos} photos`),
  options: z.array(
    z.object({
      key: z.string(),
      name: plainName.min(1, "Enter a name, such as Color"),
      values: z.array(
        z.object({
          key: z.string(),
          name: text(40).min(1, "Enter a value"),
          swatch: color,
        }),
      ),
    }),
  ),
  onSale: z.boolean(),
  dealDescription: z.string().trim(),
  variants: z
    .array(
      z.object({
        variantId: z.number().nullable(),
        rowVersion: z.string().nullable(),
        values: z.record(z.string(), z.string()),
        price: z.string().refine((amount) => parsePrice(amount) !== null, priceMessage),
        sale: z.string(),
        stock: z.string().regex(/^\d{1,6}$/, "Enter a whole number").refine((count) => Number(count) <= 100_000, "Use at most 100,000"),
        code: text(40),
        imageKey: z.string(),
      }),
    )
    .max(maxVariants, `A product can have up to ${maxVariants} variants. Remove some rows or values.`),
  facts: z
    .array(
      z
        .object({ name: plainName, value: text(80), asked: z.boolean() })
        .refine((fact) => fact.name || !fact.value, { path: ["name"], message: "Enter a name, such as Material" }),
    )
    .refine((facts) => filledIn(facts).length <= maxFacts, `Use at most ${maxFacts} facts`),
}).superRefine(({ onSale, dealDescription, variants }, context) => {
  if (!onSale) return;
  if (dealDescription.length > 200) context.addIssue({ code: "custom", path: ["dealDescription"], message: "Use at most 200 characters" });
  const refuse = (row: number, message: string) => context.addIssue({ code: "custom", path: ["variants", row, "sale"], message });
  const wrong = variants.map(({ price, sale }, i) => {
    const regular = parsePrice(price);
    const cents = parsePrice(sale);
    if (sale.trim() && cents === null) refuse(i, priceMessage);
    else if (cents !== null && regular !== null && cents > regular) refuse(i, `Enter a price below the regular ${formatMoney(regular)}`);
    else return false;
    return true;
  });
  if (!wrong.includes(true) && variants.every((row) => saleCents(row) === null))
    refuse(0, variants.length > 1 ? "Lower at least one price, or turn the sale off" : "Enter a price below the regular one, or turn the sale off");
});

// What a row costs while the product is on sale, or null for one that keeps its regular price
export function saleCents({ price, sale }: Pick<VariantRow, "price" | "sale">): number | null {
  const [regular, cents] = [parsePrice(price), parsePrice(sale)];
  return cents !== null && regular !== null && cents < regular ? cents : null;
}

// A row's name as the store writes it, such as "Oat, M"
export const rowName = (row: Pick<VariantRow, "values">, options: ProductValues["options"]) =>
  options.map((option) => option.values.find((value) => value.key === row.values[option.key])?.name || "Unnamed").join(", ");

export type ProductValues = z.infer<typeof FormSchema>;
type Fact = ProductValues["facts"][number];
type Photo = ProductValues["photos"][number];

const filledIn = <T extends { value: string }>(facts: T[]) => facts.filter((fact) => fact.value.trim() !== "");

let added = 0;
const newKey = () => `new-${++added}`;
export const newValue = () => ({ key: newKey(), name: "", swatch: "" });
export const newOption = () => ({ key: newKey(), name: "", values: [newValue()] });

export const askedFacts = (categories: AdminCategory[], categoryId: string) => categories.find((c) => String(c.id) === categoryId)?.facts ?? [];

// What the category asks for, in its order and ready to fill in, then everything else that was typed
export function factsFor(asked: string[], facts: Fact[]): Fact[] {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return [
    ...asked.map((name) => ({ name, value: facts.find((fact) => fact.value && same(fact.name, name))?.value ?? "", asked: true })),
    ...facts.filter((fact) => (fact.value || !fact.asked) && !asked.some((name) => same(name, fact.name))).map((fact) => ({ ...fact, asked: false })),
  ];
}

// What a photo goes by, on its tile and in a row's select
export const photoName = (index: number) => (index === 0 ? "Main" : `Photo ${index + 1}`);

// A row's own photo, or "" without one, as when it's no longer among the product's
export const ownPhoto = (imageKey: string, photos: Photo[]) => (photos.some((photo) => photo.imageKey === imageKey) ? imageKey : "");

export function initialValues(product: AdminProduct | null, categories: AdminCategory[]): ProductValues {
  if (!product) return { name: "", summary: "", description: "", categoryId: "", photos: [], options: [], onSale: false, dealDescription: "", variants: [emptyRow], facts: [] };

  const categoryId = String(product.categoryId);
  const options = product.options.map((option, i) => ({
    key: `option-${i}`,
    name: option.name,
    values: option.values.map(({ name, swatch }, j) => ({ key: `value-${i}-${j}`, name, swatch: swatch ?? "" })),
  }));
  return {
    name: product.name,
    summary: product.summary ?? "",
    description: product.description,
    categoryId,
    photos: product.photos.map((photo) => ({ ...photo, altText: photo.altText ?? "", light: photo.light ?? "" })),
    options,
    onSale: product.variants.some((variant) => variant.compareAtPriceCents !== null),
    dealDescription: product.dealDescription ?? "",
    variants: product.variants.map((variant) => ({
      variantId: variant.id,
      rowVersion: variant.rowVersion,
      values: Object.fromEntries(options.map((option, i) => [option.key, option.values.find((value) => value.name === variant.values[i])!.key])),
      price: dollarsText(variant.compareAtPriceCents ?? variant.priceCents),
      sale: variant.compareAtPriceCents === null ? "" : dollarsText(variant.priceCents),
      stock: String(variant.stock),
      code: variant.code ?? "",
      imageKey: variant.imageKey ?? "",
    })),
    facts: factsFor(askedFacts(categories, categoryId), product.facts.map((fact) => ({ ...fact, asked: false }))),
  };
}

// What the customer pays, and what's struck through beside it. A price that can't be read yet is 0.
function pricesOf(row: VariantRow, onSale: boolean) {
  const regular = parsePrice(row.price) ?? 0;
  const sale = onSale ? saleCents(row) : null;
  return { priceCents: sale ?? regular, compareAtPriceCents: sale === null ? null : regular };
}

// The product as the store's lists would show it, from what's typed so far
export function asInStore(v: ProductValues, id: number): Product {
  const [main] = v.photos;
  const rows = v.variants.map((row) => pricesOf(row, v.onSale)).toSorted((a, b) => a.priceCents - b.priceCents);
  return {
    id,
    name: v.name || "Its name",
    summary: v.summary || null,
    description: v.description,
    priceCents: rows[0].priceCents,
    maxPriceCents: rows.at(-1)!.priceCents,
    compareAtPriceCents: rows[0].compareAtPriceCents,
    onDeal: rows.some((row) => row.compareAtPriceCents !== null),
    dealDescription: v.dealDescription || null,
    // Before any stock is typed it isn't sold out yet
    stock: v.variants.every((row) => row.stock === "") ? Infinity : v.variants.reduce((sum, row) => sum + (Number(row.stock) || 0), 0),
    categoryId: Number(v.categoryId),
    categoryName: "",
    imageUrl: main.imageUrl,
    light: isHexColor(main.light) ? main.light : null,
    isCutOut: main.isCutOut,
    options: v.options.map(({ name, values }) => ({ name, values: values.map((value) => ({ name: value.name, swatch: isHexColor(value.swatch) ? value.swatch : null })) })),
    variantId: null,
  };
}

// The form as the API's request, with empty fields as null
export function toRequest(v: ProductValues) {
  return {
    name: v.name,
    summary: v.summary || null,
    description: v.description,
    categoryId: Number(v.categoryId),
    photos: v.photos.map(({ imageKey, altText, light, isCutOut }) => ({ imageKey, altText: altText || null, light: isHexColor(light) ? light : null, isCutOut })),
    options: v.options.map(({ name, values }) => ({ name, values: values.map((value) => ({ name: value.name, swatch: value.swatch || null })) })),
    dealDescription: (v.onSale && v.dealDescription) || null,
    variants: v.variants.map((row) => ({
      id: row.variantId,
      rowVersion: row.rowVersion,
      values: v.options.map((option) => option.values.find((value) => value.key === row.values[option.key])!.name),
      ...pricesOf(row, v.onSale),
      stock: Number(row.stock),
      code: row.code || null,
      // Without options there's nothing to pick a photo by
      imageKey: (v.options.length > 0 && ownPhoto(row.imageKey, v.photos)) || null,
    })),
    facts: filledIn(v.facts).map(({ name, value }) => ({ name, value })),
  };
}

// The form's own path of a field the API names, such as variants[1].priceCents
export function formFieldFor(field: string, v: ProductValues) {
  const path = field
    .replace(/\[(\d+)\]/g, ".$1")
    .replace(/^(variants\.\d+)\.priceCents$/, v.onSale ? "$1.sale" : "$1.price")
    .replace(/^(variants\.\d+)\.compareAtPriceCents$/, "$1.price")
    // Empty facts aren't sent, so the API counts without them
    .replace(/^facts\.(\d+)/, (_, i) => `facts.${v.facts.indexOf(filledIn(v.facts)[Number(i)])}`);
  return path as FieldPath<ProductValues>;
}
