"use client";

import { useEffect } from "react";
import { storeThemeCookie, type StoreTheme } from "@/lib/themes";

// For the page a visitor gets when the API can't be reached: the theme is in the settings, which it can't read either
export function RememberStoreTheme({ theme }: { theme: StoreTheme }) {
  useEffect(() => {
    document.cookie = `${storeThemeCookie}=${theme}; path=/; max-age=31536000; samesite=lax`;
  }, [theme]);
  return null;
}
