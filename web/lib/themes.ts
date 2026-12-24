import type { Surfaces } from "./brand-colors";

export type StoreTheme = "night_studio" | "atelier";

// The theme this browser last saw the store in
export const storeThemeCookie = "store_theme";

type ThemeInfo = {
  label: string;
  // The page and card colors in globals.css, which a store's accent is checked against
  surfaces: Surfaces;
};

// The storefront's built-in looks. Each is a set of tokens in globals.css (Night Studio on :root, the others
// under [data-store-theme]); the pages and components are the same.
export const storeThemes: Record<StoreTheme, ThemeInfo> = {
  night_studio: {
    label: "Night Studio",
    surfaces: { light: ["#f6f6f7", "#ffffff"], dark: ["#09090b", "#111114"] },
  },
  atelier: {
    label: "Atelier",
    surfaces: { light: ["#f4f0e8", "#fbf9f5"], dark: ["#15130f", "#1c1a16"] },
  },
};
