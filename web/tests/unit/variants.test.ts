import { describe, expect, it } from "vitest";
import type { ProductDetail, Variant } from "@/lib/api/types";
import { addressOf, choiceIn, offerOf, pick } from "@/lib/variants";

const variant = (id: number, stock: number, priceCents: number, ...values: string[]) => ({ id, stock, priceCents, compareAtPriceCents: null, values }) as Variant;
const values = (swatch: string | null, ...names: string[]) => names.map((name) => ({ name, swatch }));

// Nobody makes a small in moss
const oatS = variant(1, 0, 4000, "Oat", "S");
const oatM = variant(2, 3, 5000, "Oat", "M");
const mossM = variant(3, 0, 5000, "Moss", "M");
const mossL = variant(4, 5, 6000, "Moss", "L");
const sweater: Pick<ProductDetail, "options" | "variants"> = {
  options: [{ name: "Color", values: values("#808000", "Oat", "Moss") }, { name: "Size", values: values(null, "S", "M", "L") }],
  variants: [oatS, oatM, mossM, mossL],
};
const at = (address: string) => choiceIn(sweater, new URLSearchParams(address));

describe("choiceIn", () => {
  it("opens with a color in stock and the size still to choose, also when the variant asked for is no longer sold", () => {
    expect(at("")).toEqual({ variant: oatM, picked: ["Oat", null] });
    expect(at("variant=99")).toEqual({ variant: oatM, picked: ["Oat", null] });
  });

  it("opens on the variant in the address, sold out or not", () => {
    expect(at("variant=3")).toEqual({ variant: mossM, picked: ["Moss", "M"] });
  });

  it("leaves nothing to choose where a size is the only one", () => {
    const one = { options: [{ name: "Size", values: values(null, "M") }], variants: [variant(5, 1, 100, "M")] };
    expect(choiceIn(one, new URLSearchParams()).picked).toEqual(["M"]);
  });
});

describe("pick", () => {
  it("keeps the rest as it is, picked or still to choose, and its address opens on the same", () => {
    const moss = pick(sweater, at(""), 0, "Moss");
    expect(moss).toEqual({ variant: mossL, picked: ["Moss", null] });
    expect(at(addressOf(moss))).toEqual(moss);
    expect(pick(sweater, moss, 1, "M")).toEqual({ variant: mossM, picked: ["Moss", "M"] });
  });

  it("asks for the size again when the color doesn't come in it", () => {
    expect(pick(sweater, at("variant=1"), 0, "Moss")).toEqual({ variant: mossL, picked: ["Moss", null] });
  });
});

describe("offerOf", () => {
  it("has the prices and the stock of every size until one is picked", () => {
    expect(offerOf(sweater, at(""))).toMatchObject({ priceCents: 4000, maxPriceCents: 5000, stock: 3 });
    expect(offerOf(sweater, at("variant=4"))).toMatchObject({ priceCents: 6000, maxPriceCents: 6000, stock: 5 });
  });
});
