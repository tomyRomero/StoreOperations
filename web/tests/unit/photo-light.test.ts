import { describe, expect, it } from "vitest";
import { lookOf } from "@/lib/photo-light";
import { toOklch } from "@/lib/brand-colors";

const side = 20;
type Pixel = [number, number, number, number];
const clear: Pixel = [0, 0, 0, 0];

// Goods in the middle of a picture, on what's around them
const picture = (goods: Pixel, around: Pixel) =>
  new Uint8ClampedArray(
    Array.from({ length: side * side }, (_, i) => {
      const inside = [i % side, Math.floor(i / side)].every((at) => at > 4 && at < 15);
      return inside ? goods : around;
    }).flat(),
  );

describe("lookOf", () => {
  it("tells a cut-out from a photograph, on white too", () => {
    expect(lookOf(picture([200, 60, 40, 255], clear), side, side).isCutOut).toBe(true);
    expect(lookOf(picture([200, 60, 40, 255], [255, 255, 255, 255]), side, side).isCutOut).toBe(false);
  });

  it("lights goods in their own color, and colorless ones in blue", () => {
    const hue = (goods: Pixel) => toOklch(lookOf(picture(goods, clear), side, side).light).h;
    expect(Math.abs(hue([140, 40, 30, 255]) - toOklch("#8c281e").h)).toBeLessThan(12);
    expect(lookOf(picture([28, 28, 28, 255], clear), side, side).light).toBe("#4D97FF");
  });
});
