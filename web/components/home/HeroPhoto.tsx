"use client";

import { getImageProps } from "next/image";
import type { StoreSettings } from "@/lib/api/types";
import type { Theme } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";

type Props = {
  storefront: StoreSettings["storefront"];
  // As the server knows it: the visitor's choice, or nothing while they follow their device
  theme: Theme | undefined;
};

// Whole pixels, only for the picture's shape: each is served at the width of the screen
const wide = { width: 2592, height: 1350 };
const tall = { width: 1080, height: 990 };

// The store's photo: wide on a large screen and tall on a phone, light or dark. A <picture> has the browser
// download the one that's shown and no other, and the theme switch changes it. A store that hasn't given all
// four gets the nearest it has.
export function HeroPhoto({ storefront, theme: chosen }: Props) {
  const { heroImageUrl, heroImageDarkUrl, heroTallImageUrl, heroTallImageDarkUrl } = storefront;
  const { theme: seen } = useTheme();
  const theme = seen ?? chosen;

  const photo = (order: (string | null)[], size: typeof wide) => {
    const src = order.find((url) => url !== null) ?? "";
    return getImageProps({ src, alt: "", sizes: "100vw", ...size }).props;
  };
  const wideLight = photo([heroImageUrl, heroImageDarkUrl, heroTallImageUrl, heroTallImageDarkUrl], wide);
  const wideDark = photo([heroImageDarkUrl, heroImageUrl, heroTallImageDarkUrl, heroTallImageUrl], wide);
  const tallLight = photo([heroTallImageUrl, heroTallImageDarkUrl, heroImageUrl, heroImageDarkUrl], tall);
  const tallDark = photo([heroTallImageDarkUrl, heroTallImageUrl, heroImageDarkUrl, heroImageUrl], tall);

  const large = "(width >= 64rem)";
  const { srcSet, ...rest } = theme === "dark" ? tallDark : tallLight;

  // On a narrow window the goods end so close to the photo's lower edge that it's lifted clear of the strip under them
  return (
    <picture>
      {!theme && <source media={`${large} and (prefers-color-scheme: dark)`} srcSet={wideDark.srcSet} sizes="100vw" />}
      <source media={large} srcSet={(theme === "dark" ? wideDark : wideLight).srcSet} sizes="100vw" />
      {!theme && <source media="(prefers-color-scheme: dark)" srcSet={tallDark.srcSet} sizes="100vw" />}
      <img
        {...rest}
        srcSet={srcSet}
        alt=""
        loading="eager"
        fetchPriority="high"
        className="aspect-[1080/990] w-full object-cover mask-[linear-gradient(#000_87%,transparent)] lg:absolute lg:inset-x-0 lg:bottom-[max(0px,7rem-7.8vw)] lg:-z-10 lg:aspect-[1.92] lg:mask-[linear-gradient(transparent,#000_34%,#000_80%,transparent)]"
      />
    </picture>
  );
}
