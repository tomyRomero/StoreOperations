import type { HomeSection, StoreSettings } from "./api/types";

// The storefront's words, from Theme and brand in the console. Anything a store hasn't filled in falls back to
// wording built from its name, so a new store reads well before it's set up.

// What the store calls what it sells: "supply" and "supplies", or "product" and "products"
export function nounsOf(settings: StoreSettings): { one: string; many: string } {
  return { one: settings.storefront.productNoun, many: settings.storefront.productNounPlural };
}

// "1 supply", "1,204 supplies"
export function countOf(n: number, settings: StoreSettings): string {
  const { one, many } = nounsOf(settings);
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export type HeroCopy = { headline: string; highlight: string | null; text: string | null; button: string };

export function heroCopy(settings: StoreSettings): HeroCopy {
  const { storefront } = settings;
  return {
    headline: storefront.heroHeadline ?? settings.storeName,
    highlight: storefront.heroHighlight,
    text: storefront.heroText ?? storefront.tagline,
    button: storefront.heroButtonLabel ?? `Shop all ${nounsOf(settings).many}`,
  };
}

export const homeSectionLabels: Record<HomeSection, string> = {
  categories: "Shop by department",
  deals: "On sale",
  new_in: "Just in",
  under_price: "Under a price",
  newsletter: "Newsletter sign-up",
};

// Paragraphs separated by blank lines
export function paragraphs(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export type SocialLink = { name: string; href: string };

export function socialLinksOf(settings: StoreSettings): SocialLink[] {
  const { social } = settings.storefront;
  const links: [string, string | null][] = [
    ["Instagram", social.instagram],
    ["TikTok", social.tikTok],
    ["Pinterest", social.pinterest],
    ["YouTube", social.youTube],
    ["Facebook", social.facebook],
  ];
  return links.filter((link): link is [string, string] => !!link[1]).map(([name, href]) => ({ name, href }));
}
