import type { ProductDetail, Variant } from "./api/types";

type Goods = Pick<ProductDetail, "options" | "variants">;
// The value picked of each option, null where one is still to choose
type Picked = (string | null)[];
// What a product page shows
export type Choice = { variant: Variant; picked: Picked };

const having = (variants: Variant[], picked: Picked) => variants.filter((v) => picked.every((value, i) => value === null || value === v.values[i]));

// The first variant in stock with all that's wanted. A color nobody picked comes with it, because it's what the photo
// shows. Any other option with more than one value stays open, so nobody buys a size they never chose.
function choose({ options, variants }: Goods, wanted: Picked): Choice {
  const left = having(variants, wanted);
  const variant = left.find((v) => v.stock > 0) ?? left[0];
  const picked = options.map(({ values }, i) => wanted[i] ?? (values.length > 1 && !values.some((value) => value.swatch) ? null : variant.values[i]));
  return { variant, picked };
}

// From the page's address: "?variant=12" is picked whole, and in "?variant=12&open=1" the second option is still to choose
export function choiceIn(product: Goods, address: URLSearchParams): Choice {
  const asked = product.variants.find((v) => String(v.id) === address.get("variant"));
  const open = address.getAll("open");
  return choose(product, product.options.map((_, i) => (asked && !open.includes(String(i)) ? asked.values[i] : null)));
}

export function addressOf({ variant, picked }: Choice): string {
  return `?variant=${variant.id}${picked.map((value, i) => (value === null ? `&open=${i}` : "")).join("")}`;
}

// Where picking a value leads. The rest stays as picked, or is to choose again when no variant has both.
export function pick(product: Goods, { picked }: Choice, option: number, value: string): Choice {
  const next = picked.with(option, value);
  return choose(product, having(product.variants, next).length > 0 ? next : next.map((own, i) => (i === option ? own : null)));
}

// The prices and the stock of every variant it can still become, as a card has them for the whole product
export function offerOf({ variants }: Goods, { picked }: Choice) {
  const left = having(variants, picked).sort((a, b) => a.priceCents - b.priceCents);
  const { priceCents, compareAtPriceCents } = left[0];
  return { priceCents, compareAtPriceCents, maxPriceCents: left.at(-1)!.priceCents, stock: left.reduce((sum, v) => sum + v.stock, 0) };
}
