"use client";

import type { ProductDetail } from "@/lib/api/types";
import { addressOf, pick } from "@/lib/variants";
import { ChoicePill } from "./ChoicePill";
import { ColorChoice } from "./ColorChoice";
import { useVariant } from "./use-variant";

// A group of radio buttons for each option, so the arrow keys move through its values: circles for colors, pills
// for the rest. One that's sold out with the rest of the pick says so. A color can still be looked at then.
export function ProductOptions({ product }: { product: ProductDetail }) {
  const choice = useVariant(product);

  return product.options.map((option, i) => (
    <fieldset key={option.name} id={`option-${i}`} className="min-w-0">
      <legend className="mb-2.5 font-medium">
        {option.name}
        {option.values.some((value) => value.swatch) && <span className="ml-2 font-normal text-muted-foreground">{choice.picked[i]}</span>}
      </legend>
      <div className="flex flex-wrap items-center gap-2.5">
        {option.values.map(({ name, swatch }) => {
          const next = pick(product, choice, i, name);
          const soldOut = next.variant.stock <= 0;
          const radio = {
            type: "radio",
            value: name,
            checked: choice.picked[i] === name,
            // In place of the current address, so Back leaves the product instead of walking through the picks
            onChange: () => window.history.replaceState(null, "", addressOf(next)),
          };
          return swatch ? (
            <ColorChoice key={name} {...radio} field={option.name} color={swatch} name={name} note={soldOut ? "sold out" : undefined} className="size-11" />
          ) : (
            <ChoicePill key={name} {...radio} name={option.name} disabled={soldOut}>
              {name}
              {soldOut && <span className="text-sm font-normal opacity-70">Sold out</span>}
            </ChoicePill>
          );
        })}
      </div>
    </fieldset>
  ));
}
