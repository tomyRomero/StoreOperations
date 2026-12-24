import { describe, expect, it } from "vitest";
import { emptyRow, rowsFor, rowsLost, type VariantRow } from "@/lib/variant-rows";

const option = (key: string, ...values: string[]) => ({ key, values: values.map((value) => ({ key: value })) });
const row = (variantId: number, color: string, size: string): VariantRow => ({
  ...emptyRow, variantId, rowVersion: `v${variantId}`, values: { color, size }, price: "45.00", stock: "7", code: `SW-${variantId}`,
});
const shown = (rows: VariantRow[]) => rows.map((r) => [r.variantId, ...Object.values(r.values)]);

const brings = (added: string) => (values: string[]) => values.includes(added);

const size = option("size", "s", "m");
const rows = [row(1, "oat", "s"), row(2, "oat", "m"), row(3, "moss", "s"), row(4, "moss", "m")];

describe("rowsFor", () => {
  it("adds a new value's combinations with the first row's price and no stock", () => {
    const next = rowsFor([option("color", "oat", "moss", "ink"), size], rows, brings("ink"));

    expect(next.slice(0, 4)).toEqual(rows);
    expect(next.slice(4)).toEqual([
      { ...emptyRow, values: { color: "ink", size: "s" }, price: "45.00", stock: "0" },
      { ...emptyRow, values: { color: "ink", size: "m" }, price: "45.00", stock: "0" },
    ]);
  });

  it("gives a new row the regular price while the first one is on a deal", () => {
    const onDeal = rows.map((r) => ({ ...r, sale: "30.00" }));
    expect(rowsFor([option("color", "oat", "moss", "ink"), size], onDeal, brings("ink"))[4]).toMatchObject({ price: "45.00", sale: "" });
  });

  it("keeps the rows of a value that's renamed or moved", () => {
    const renamed = { key: "color", values: [{ key: "moss", name: "Forest" }, { key: "oat", name: "Oat" }] };
    expect(rowsFor([renamed, size], rows)).toEqual([rows[2], rows[3], rows[0], rows[1]]);
  });

  it("takes a removed value's rows along", () => {
    expect(rowsFor([option("color", "moss"), size], rows)).toEqual([rows[2], rows[3]]);
  });

  it("leaves a removed row out until the missing ones are put back", () => {
    const without = rows.slice(0, 3);
    expect(shown(rowsFor([option("color", "oat", "moss"), option("size", "s", "m", "l")], without, brings("l")))).toEqual([
      [1, "oat", "s"], [2, "oat", "m"], [null, "oat", "l"], [3, "moss", "s"], [null, "moss", "l"],
    ]);
    expect(shown(rowsFor([option("color", "oat", "moss"), size], without, () => true))).toEqual([
      [1, "oat", "s"], [2, "oat", "m"], [3, "moss", "s"], [null, "moss", "m"],
    ]);
  });

  it("doesn't take a value whose rows were all removed for a new one", () => {
    const onlyOat = rows.slice(0, 2);
    expect(shown(rowsFor([option("color", "oat", "moss", "ink"), size], onlyOat, brings("ink")))).toEqual([
      [1, "oat", "s"], [2, "oat", "m"], [null, "ink", "s"], [null, "ink", "m"],
    ]);
  });

  it("carries the rows over when an option is added or removed", () => {
    const plain = { ...emptyRow, variantId: 9, price: "20.00", stock: "3" };
    expect(rowsFor([option("size", "s")], [plain])).toEqual([{ ...plain, values: { size: "s" } }]);
    expect(shown(rowsFor([option("color", "oat", "moss")], rows))).toEqual([[1, "oat"], [3, "moss"]]);
    expect(rowsFor([], rows)).toEqual([{ ...rows[0], values: {} }]);
  });
});

describe("rowsLost", () => {
  it("names the rows that go with an option or a value", () => {
    expect(rowsLost([option("color", "oat", "moss")], rows)).toEqual([rows[1], rows[3]]);
    expect(rowsLost([option("color", "moss"), size], rows)).toEqual([rows[0], rows[1]]);
    expect(rowsLost([option("color", "oat", "moss"), size], rows)).toEqual([]);
  });
});
