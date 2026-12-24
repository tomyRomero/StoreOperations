import * as z from "@/lib/validation/zod";
import type { AdminStorefront, HomeSection, UpdateStorefrontRequest } from "@/lib/api/types";
import { isHexColor } from "@/lib/brand-colors";
import { dollarsText, parsePrice } from "@/lib/money";
import type { StorefrontDraft } from "@/lib/storefront-draft";
import { color, image, text } from "@/lib/validation/fields";

// The Theme and brand form's fields, and how they map to the API's request and to the preview's draft

const allSections: HomeSection[] = ["categories", "deals", "new_in", "under_price", "newsletter"];
export const socialFields = [
  ["instagramUrl", "Instagram", "instagram"],
  ["tikTokUrl", "TikTok", "tikTok"],
  ["pinterestUrl", "Pinterest", "pinterest"],
  ["youTubeUrl", "YouTube", "youTube"],
  ["facebookUrl", "Facebook", "facebook"],
] as const;

// A few starting points; any color works, and its shade is adjusted for contrast either way
export const swatches = [
  ["Ultramarine", "#1F3BDB"],
  ["Violet", "#6C4BF4"],
  ["Magenta", "#B8168F"],
  ["Vermilion", "#E5482A"],
  ["Amber", "#C77700"],
  ["Viridian", "#0E7C5A"],
] as const;

const link = text(300).regex(/^(https:\/\/\S+)?$/, "Use the full address, starting with https://");

// The home page's photo, once for each shape and mode
export const heroPhotos = [
  ["heroImage", "Wide, light"],
  ["heroImageDark", "Wide, dark"],
  ["heroTallImage", "Tall, light"],
  ["heroTallImageDark", "Tall, dark"],
] as const;

// Whether the row that the amount is for is on the home page
export const showsUnderPrice = (sections: { key: string; on: boolean }[]) => sections.some(({ key, on }) => key === "under_price" && on);

export const FormSchema = z.object({
  storeName: text(100).min(1, "Enter the store's name"),
  theme: z.enum(["night_studio", "atelier"]),
  tagline: text(120),
  description: text(300),
  logo: image,
  accentColor: color,
  productNoun: text(40).min(1, "Enter a word"),
  productNounPlural: text(40).min(1, "Enter a word"),
  heroHeadline: text(80),
  heroHighlight: text(80),
  heroText: text(300),
  heroButtonLabel: text(40),
  heroImage: image,
  heroImageDark: image,
  heroTallImage: image,
  heroTallImageDark: image,
  underPrice: z.string(),
  sections: z.array(z.object({ key: z.enum(["categories", "deals", "new_in", "under_price", "newsletter"]), on: z.boolean() })),
  aboutText: text(4000),
  contactPhone: text(40),
  contactAddress: text(300),
  instagramUrl: link,
  tikTokUrl: link,
  pinterestUrl: link,
  youTubeUrl: link,
  facebookUrl: link,
}).refine(({ sections, underPrice }) => !showsUnderPrice(sections) || underPrice.trim() === "" || parsePrice(underPrice) !== null, {
  path: ["underPrice"],
  message: "Enter an amount up to $100,000, or leave it empty",
});

export type Values = z.infer<typeof FormSchema>;


const imageOf = (key: string | null, url: string | null) => (key && url ? { key, url } : null);

export function initialValues(opened: AdminStorefront): Values {
  const { storeName, storefront: s } = opened;
  return {
    storeName,
    theme: s.theme,
    tagline: s.tagline ?? "",
    description: s.description ?? "",
    logo: imageOf(opened.logoImageKey, s.logoUrl),
    accentColor: s.accentColor ?? "",
    productNoun: s.productNoun,
    productNounPlural: s.productNounPlural,
    heroHeadline: s.heroHeadline ?? "",
    heroHighlight: s.heroHighlight ?? "",
    heroText: s.heroText ?? "",
    heroButtonLabel: s.heroButtonLabel ?? "",
    heroImage: imageOf(opened.heroImageKey, s.heroImageUrl),
    heroImageDark: imageOf(opened.heroImageDarkKey, s.heroImageDarkUrl),
    heroTallImage: imageOf(opened.heroTallImageKey, s.heroTallImageUrl),
    heroTallImageDark: imageOf(opened.heroTallImageDarkKey, s.heroTallImageDarkUrl),
    underPrice: s.underPriceCents === null ? "" : dollarsText(s.underPriceCents),
    // The rows that are on, in their order, then the ones that are off
    sections: [...s.homeSections.map((key) => ({ key, on: true })), ...allSections.filter((key) => !s.homeSections.includes(key)).map((key) => ({ key, on: false }))],
    aboutText: s.aboutText ?? "",
    contactPhone: s.contactPhone ?? "",
    contactAddress: s.contactAddress ?? "",
    instagramUrl: s.social.instagram ?? "",
    tikTokUrl: s.social.tikTok ?? "",
    pinterestUrl: s.social.pinterest ?? "",
    youTubeUrl: s.social.youTube ?? "",
    facebookUrl: s.social.facebook ?? "",
  };
}

const valid = (value: string, max: number) => (value.trim() && value.trim().length <= max ? value.trim() : null);
const safeLink = (value: string) => (/^https:\/\/\S+$/.test(value.trim()) && value.trim().length <= 300 ? value.trim() : null);

// The preview shows what's valid so far; anything half-typed shows as not filled in
export function toDraft(v: Values, mode: "light" | "dark"): StorefrontDraft {
  return {
    storeName: valid(v.storeName, 100) ?? "Your store",
    theme: v.theme,
    mode,
    tagline: valid(v.tagline, 120),
    description: valid(v.description, 300),
    logoUrl: v.logo?.url ?? null,
    accentColor: isHexColor(v.accentColor) ? v.accentColor : null,
    productNoun: valid(v.productNoun, 40) ?? "product",
    productNounPlural: valid(v.productNounPlural, 40) ?? "products",
    heroHeadline: valid(v.heroHeadline, 80),
    heroHighlight: valid(v.heroHighlight, 80),
    heroText: valid(v.heroText, 300),
    heroButtonLabel: valid(v.heroButtonLabel, 40),
    heroImageUrl: v.heroImage?.url ?? null,
    heroImageDarkUrl: v.heroImageDark?.url ?? null,
    heroTallImageUrl: v.heroTallImage?.url ?? null,
    heroTallImageDarkUrl: v.heroTallImageDark?.url ?? null,
    underPriceCents: parsePrice(v.underPrice),
    homeSections: v.sections.filter((s) => s.on).map((s) => s.key),
    // Only the About page shows it, and it's the longest field, so only that page's preview carries it
    aboutText: valid(v.aboutText, 4000),
    contactPhone: valid(v.contactPhone, 40),
    contactAddress: valid(v.contactAddress, 300),
    social: {
      instagram: safeLink(v.instagramUrl),
      tikTok: safeLink(v.tikTokUrl),
      pinterest: safeLink(v.pinterestUrl),
      youTube: safeLink(v.youTubeUrl),
      facebook: safeLink(v.facebookUrl),
    },
  };
}

// The fields of the form as the API names them, for its errors
export const formFieldFor: Record<string, keyof Values> = {
  homeSections: "sections",
  underPriceCents: "underPrice",
  logoImageKey: "logo",
  heroImageKey: "heroImage",
  heroImageDarkKey: "heroImageDark",
  heroTallImageKey: "heroTallImage",
  heroTallImageDarkKey: "heroTallImageDark",
};

// The form as the API's update request, with empty fields as null
export function toRequest(v: Values, rowVersion: string): UpdateStorefrontRequest {
  return {
    storeName: v.storeName,
    theme: v.theme,
    tagline: v.tagline || null,
    description: v.description || null,
    logoImageKey: v.logo?.key ?? null,
    accentColor: v.accentColor || null,
    productNoun: v.productNoun,
    productNounPlural: v.productNounPlural,
    heroHeadline: v.heroHeadline || null,
    heroHighlight: v.heroHighlight || null,
    heroText: v.heroText || null,
    heroButtonLabel: v.heroButtonLabel || null,
    heroImageKey: v.heroImage?.key ?? null,
    heroImageDarkKey: v.heroImageDark?.key ?? null,
    heroTallImageKey: v.heroTallImage?.key ?? null,
    heroTallImageDarkKey: v.heroTallImageDark?.key ?? null,
    homeSections: v.sections.filter((s) => s.on).map((s) => s.key),
    underPriceCents: parsePrice(v.underPrice),
    aboutText: v.aboutText || null,
    contactPhone: v.contactPhone || null,
    contactAddress: v.contactAddress || null,
    instagramUrl: v.instagramUrl || null,
    tikTokUrl: v.tikTokUrl || null,
    pinterestUrl: v.pinterestUrl || null,
    youTubeUrl: v.youTubeUrl || null,
    facebookUrl: v.facebookUrl || null,
    rowVersion,
  };
}
