import { describe, expect, it } from "vitest";
import { hueGroups, hueOf } from "@/lib/hues";

describe("hueOf", () => {
  it.each([
    ["#ECE6DA", "White"],
    ["#E8D9BD", "White"],
    ["#DDD0B5", "Beige"],
    ["#8A8D91", "Gray"],
    ["#22252A", "Black"],
    ["#9C4A26", "Brown"],
    ["#5B3A29", "Brown"],
    ["#D5402B", "Red"],
    ["#F58220", "Orange"],
    ["#C98D25", "Yellow"],
    ["#2F5A44", "Green"],
    ["#141C33", "Blue"],
    ["#6B3FA0", "Purple"],
    ["#F4A6C0", "Pink"],
  ])("calls %s %s", (swatch, hue) => {
    expect(hueOf(swatch)).toBe(hue);
  });
});

describe("hueGroups", () => {
  it("gathers a store's own colors under one circle, and leaves out values without one", () => {
    const groups = hueGroups([{ name: "Navy", swatch: "#2F4D78" }, { name: "Bone", swatch: "#ECE6DA" }, { name: "Blue", swatch: "#2F5D8A" }, { name: "Mixed", swatch: null }]);
    expect(groups.map(({ name, values }) => [name, values])).toEqual([
      ["White", ["Bone"]],
      ["Blue", ["Navy", "Blue"]],
    ]);
  });
});
