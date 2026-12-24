import { Check } from "lucide-react";
import type { FilterChoices } from "@/lib/api/types";
import { hueGroups } from "@/lib/hues";
import { dollarsText } from "@/lib/money";
import { priceRange, type ProductFilters as Filters } from "@/lib/product-filters";
import { cn } from "@/lib/utils";
import { ColorChoice } from "./ColorChoice";
import { Swatch } from "./Swatch";

type Props = {
  // The options, facts and prices of the products in the chosen categories
  choices: FilterChoices;
  // Offered while something is on a deal, or to take the filter off
  hasDeals: boolean;
  filters: Filters;
  onChange: (filters: Filters) => void;
  // Taller rows and named colors, for a thumb
  roomy?: boolean;
};

type Option = FilterChoices["options"][number];
const hasColors = ({ values }: Option) => values.some((value) => value.swatch);

// Everything a list can be narrowed down to. The boxes show the filters they're given and say what each change
// would make of them; whoever holds them decides when that becomes the address. Their names and values are what
// the address has too, so in a plain form they work without JavaScript.
export function ProductFilters({ choices, hasDeals, filters, onChange, roomy = false }: Props) {
  const change = (part: Partial<Filters>) => onChange({ ...filters, page: 1, ...part });
  const range = priceRange(filters);
  const aStep = filters.minCents === null && choices.prices.some((step) => step.maxCents === filters.maxCents);
  const row = { roomy, type: "checkbox" };

  const optionGroup = ({ name, values }: Option) => {
    const chosen = (value: string) => filters.options.includes(`${name}:${value}`);
    // Puts these on, or takes them off when any of them is on
    const toggle = (some: string[]) => {
      const named = some.map((value) => `${name}:${value}`);
      const kept = filters.options.filter((option) => !named.includes(option));
      change({ options: some.some(chosen) ? kept : [...kept, ...named] });
    };
    const hues = hueGroups(values);
    const plain = values.filter((value) => !value.swatch);

    return (
      <FilterGroup key={name} title={name}>
        {hues.length > 0 && (
          <div className={cn("flex flex-wrap py-1", roomy ? "gap-x-4 gap-y-3" : "gap-3")}>
            {hues.map((hue) => (
              <ColorChoice
                key={hue.name}
                type="checkbox"
                color={hue.color}
                name={hue.name}
                field="option"
                value={hue.values.map((value) => `${name}:${value}`).join("\n")}
                checked={hue.values.some(chosen)}
                onChange={() => toggle(hue.values)}
                showName={roomy}
                className={roomy ? "size-11" : "size-7.5"}
              />
            ))}
          </div>
        )}
        {plain.map((value) => (
          <FilterRow key={value.name} {...row} name="option" value={`${name}:${value.name}`} count={value.count} checked={chosen(value.name)} onChange={() => toggle([value.name])}>
            {value.name}
          </FilterRow>
        ))}
      </FilterGroup>
    );
  };

  return (
    <>
      {(choices.prices.length > 0 || range) && (
        <FilterGroup title="Price">
          {/* A range that isn't one of the steps, from a shared address */}
          {range && !aStep && (
            <FilterRow {...row} round checked onChange={() => change({ minCents: null, maxCents: null })}>
              {range}
            </FilterRow>
          )}
          {choices.prices.map(({ maxCents, count }) => {
            const checked = aStep && filters.maxCents === maxCents;
            return (
              <FilterRow
                key={maxCents}
                {...row}
                round
                name="max"
                value={dollarsText(maxCents)}
                count={count}
                checked={checked}
                onChange={() => change({ minCents: null, maxCents: checked ? null : maxCents })}
              >
                {priceRange({ ...filters, minCents: null, maxCents })}
              </FilterRow>
            );
          })}
        </FilterGroup>
      )}

      {choices.options.filter(hasColors).map(optionGroup)}

      <FilterGroup title="Show only">
        <FilterSwitch roomy={roomy} name="inStock" checked={filters.inStock} onChange={() => change({ inStock: !filters.inStock })}>
          In stock
        </FilterSwitch>
        {(hasDeals || filters.onSale) && (
          <FilterSwitch roomy={roomy} name="sale" checked={filters.onSale} onChange={() => change({ onSale: !filters.onSale })}>
            On sale
          </FilterSwitch>
        )}
      </FilterGroup>

      {choices.options.filter((option) => !hasColors(option)).map(optionGroup)}

      {choices.facts.map(({ name, values }) => (
        <FilterGroup key={name} title={name}>
          {values.map((value) => {
            const fact = `${name}:${value.name}`;
            const checked = filters.facts.includes(fact);
            return (
              <FilterRow
                key={value.name}
                {...row}
                name="fact"
                value={fact}
                count={value.count}
                checked={checked}
                onChange={() => change({ facts: checked ? filters.facts.filter((other) => other !== fact) : [...filters.facts, fact] })}
              >
                {value.name}
              </FilterRow>
            );
          })}
        </FilterGroup>
      ))}
    </>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid min-w-0">
      <legend className="mb-2 font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}

const rowClasses =
  "relative flex cursor-pointer items-center gap-[11px] py-1 leading-snug text-muted-foreground transition-colors hover:text-foreground has-checked:text-foreground";

type RowProps = React.ComponentProps<"input"> & {
  roomy: boolean;
  // A round mark, for prices: only one of them can be on
  round?: boolean;
  // How many products it stands for
  count?: number;
};

function FilterRow({ roomy, round = false, count, children, ...input }: RowProps) {
  const shape = round ? "rounded-full" : "rounded-[7px]";
  return (
    <label className={cn(rowClasses, roomy ? "min-h-12 text-base" : "min-h-9.5 text-[15px]")}>
      <span className="relative inline-grid size-5 shrink-0 place-items-center">
        <input {...input} className={cn("peer size-5 cursor-pointer appearance-none border-[1.5px] border-input transition-colors checked:border-primary checked:bg-primary", shape)} />
        <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute size-[13px] text-primary-foreground opacity-0 peer-checked:opacity-100" />
      </span>
      <span className="min-w-0 grow [overflow-wrap:anywhere]">{children}</span>
      {count !== undefined && <span className="text-sm tabular-nums text-muted-foreground">{count}</span>}
    </label>
  );
}

// A switch built on a real checkbox, so it submits with the form and works before JavaScript loads
function FilterSwitch({ roomy, children, ...input }: React.ComponentProps<"input"> & { roomy: boolean }) {
  return (
    <label className={cn(rowClasses, "justify-between", roomy ? "min-h-12 text-base" : "min-h-9.5 text-[15px]")}>
      {children}
      <span className="relative inline-flex shrink-0">
        <input
          {...input}
          type="checkbox"
          role="switch"
          value="1"
          className="peer h-6 w-10 cursor-pointer appearance-none rounded-full bg-input transition-colors checked:bg-success"
        />
        <span aria-hidden className="pointer-events-none absolute left-[3px] top-[3px] size-[18px] rounded-full bg-white shadow-sm transition duration-200 peer-checked:translate-x-4 peer-checked:bg-card" />
      </span>
    </label>
  );
}
