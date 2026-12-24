// In the console's product form an option and its values are known by keys, not names, so the rows of a value
// that's renamed or moved stay its own
type Keyed = { key: string };
type Option = Keyed & { values: Keyed[] };

// One combination of values that's sold, as the form holds it
export type VariantRow = {
  // Both null until it's saved
  variantId: number | null;
  rowVersion: string | null;
  // The key of its value for each option, by the option's key
  values: Record<string, string>;
  // What it costs without a deal
  price: string;
  // Its price while the product is on sale. Left empty, it isn't on sale with the others.
  sale: string;
  stock: string;
  code: string;
  imageKey: string;
};

export const emptyRow: VariantRow = {
  variantId: null, rowVersion: null, values: {}, price: "", sale: "", stock: "", code: "", imageKey: "",
};

// The rows after a change to the options, in the options' order. A combination without a row stays out, unless `comes`
// says otherwise by the keys of its values: a new value brings its own, and putting back brings them all. Those start
// with the first row's regular price and no stock.
export function rowsFor(options: Option[], rows: VariantRow[], comes: (values: string[]) => boolean = () => false): VariantRow[] {
  const [first] = rows;
  // The rows there are take a new option's first value, so they keep their stock and their past orders
  const placed = rows.map((row) => ({
    ...row,
    values: Object.fromEntries(options.map((option) => [option.key, row.values[option.key] ?? option.values[0].key])),
  }));

  return combinations(options).flatMap((values) => {
    // Without an option that's gone several rows can fit; the first one stays
    const row = placed.find((r) => options.every(({ key }) => r.values[key] === values[key]));
    if (row) return [row];
    return comes(Object.values(values)) ? [{ ...emptyRow, values, price: first.price, stock: "0" }] : [];
  });
}

// The rows that go with a change to the options: a value of theirs is gone, or an earlier row is the same without the
// option that is
export function rowsLost(options: Option[], rows: VariantRow[]): VariantRow[] {
  const kept = new Set<string>();
  return rows.filter(({ values }) => {
    const combination = options.map((option) => values[option.key]).join();
    if (kept.has(combination) || !options.every((option) => option.values.some((value) => value.key === values[option.key]))) return true;
    kept.add(combination);
    return false;
  });
}

function combinations(options: Option[]): VariantRow["values"][] {
  return options.reduce<VariantRow["values"][]>(
    (all, option) => all.flatMap((values) => option.values.map((value) => ({ ...values, [option.key]: value.key }))),
    [{}],
  );
}
