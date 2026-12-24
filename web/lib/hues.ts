import { toOklch } from "./brand-colors";

// The plain colors a store's own ("Midnight", "Ochre") are grouped under, in the order they're offered, each
// with the color its circle shows
const hues = {
  White: "#f1eee6",
  Beige: "#d8c8a8",
  Gray: "#9a9ca3",
  Black: "#1d1d1f",
  Brown: "#8a4a26",
  Red: "#cf402b",
  Orange: "#ec7f2c",
  Yellow: "#e3a92f",
  Green: "#2f6a55",
  Blue: "#2f5d9a",
  Purple: "#6f4bb0",
  Pink: "#ee8fb4",
};

type Hue = keyof typeof hues;

// Brown is what a dark or a dull orange is called, beige a pale dull one, and a paler tint of anything warm passes
// for white
export function hueOf(swatch: string): Hue {
  const { l, c, h } = toOklch(swatch);
  if (c < 0.03) return l > 0.9 ? "White" : l < 0.32 ? "Black" : "Gray";
  if (l > 0.88 && c < 0.045) return "White";
  if (h < 20 || h >= 335) return l > 0.55 ? "Pink" : "Red";
  if (h < 36) return "Red";
  if (h < 100 && l > 0.72 && c < 0.07) return "Beige";
  if (h < 100 && (l < 0.62 || c < 0.07)) return "Brown";
  if (h < 70) return "Orange";
  if (h < 110) return "Yellow";
  if (h < 190) return "Green";
  if (h < 285) return "Blue";
  return "Purple";
}

export type HueGroup = { name: Hue; color: string; values: string[] };

export function hueGroups(values: { name: string; swatch?: string | null }[]): HueGroup[] {
  return (Object.keys(hues) as Hue[])
    .map((name) => ({ name, color: hues[name], values: values.filter((v) => v.swatch && hueOf(v.swatch) === name).map((v) => v.name) }))
    .filter((hue) => hue.values.length > 0);
}
