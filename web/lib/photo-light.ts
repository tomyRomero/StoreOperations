import { linearToOklch, toHex, toLinear, toOklch } from "./brand-colors";

// What a photo is: goods cut out of their background, or a photograph with one. And the color of the light a cut-out
// stands in, close to the goods' own.
type PhotoLook = { isCutOut: boolean; light: string };

// For goods without a color of their own, such as a black kettlebell
const plainLight = "#4D97FF";
const hueStep = 10;

// Judged from its pixels: four bytes each, red, green, blue and opacity, row by row
export function lookOf(pixels: Uint8ClampedArray, width: number, height: number): PhotoLook {
  // The colors of everything opaque by their hue, each added up as a direction and a length. A color counts by the
  // square of how vivid it is, so an orange cushion says more than the pale frame around it.
  const byHue = Array.from({ length: 360 / hueStep }, () => ({ a: 0, b: 0 }));
  let edge = 0;
  let clearEdge = 0;
  let opaque = 0;
  let colorful = 0;

  for (let i = 0; i < width * height; i++) {
    const [r, g, b, opacity] = pixels.subarray(i * 4, i * 4 + 4);
    const x = i % width;
    const y = Math.floor(i / width);
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
      edge++;
      if (opacity < 32) clearEdge++;
    }
    if (opacity < 200) continue;
    opaque++;
    const { c, h } = linearToOklch([toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)]);
    // Grays have a hue too, but nobody sees it
    if (c < 0.012) continue;
    const weight = c * c;
    colorful += weight;
    const near = byHue[Math.floor(h / hueStep) % byHue.length];
    near.a += weight * Math.cos((h * Math.PI) / 180);
    near.b += weight * Math.sin((h * Math.PI) / 180);
  }

  // Goods that run off the picture are a close-up, which fills its place like any photograph
  const isCutOut = clearEdge > edge * 0.85;
  if (opaque === 0 || colorful / opaque < 0.0002) return { isCutOut, light: plainLight };

  // With its neighbors, so a color on the line between two steps isn't split
  const [most] = byHue
    .map((own, i) => [byHue.at(i - 1)!, own, byHue[(i + 1) % byHue.length]].reduce((sum, next) => ({ a: sum.a + next.a, b: sum.b + next.b })))
    .toSorted((one, other) => Math.hypot(other.a, other.b) - Math.hypot(one.a, one.b));
  return { isCutOut, light: glowOf((Math.atan2(most.b, most.a) * 180) / Math.PI) };
}

// The most vivid color of a hue that's light enough to glow
function glowOf(hue: number): string {
  const shades = [0.68, 0.72, 0.76, 0.8].map((l) => toHex({ l, c: 0.2, h: hue }));
  return shades.reduce((best, shade) => (toOklch(shade).c > toOklch(best).c ? shade : best)).toUpperCase();
}

// The same for a file somebody just chose. Small is enough, and an image the browser can't read is taken for a
// photograph, which shows it as it is.
export async function lookOfFile(file: Blob): Promise<PhotoLook> {
  const side = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  try {
    const image = await createImageBitmap(file);
    context!.drawImage(image, 0, 0, side, side);
    image.close();
    return lookOf(context!.getImageData(0, 0, side, side).data, side, side);
  } catch {
    return { isCutOut: false, light: plainLight };
  }
}
