import { getImageProps } from "next/image";
import type { Theme } from "@/lib/theme";

type Props = {
  light: string;
  dark: string;
  // As the visitor chose it, or nothing while they follow their device
  theme: Theme | undefined;
};

// The store's photo beside the form on a large screen. Hidden and lazy on a smaller one, so it's never downloaded there.
export function AuthPhoto({ light, dark, theme }: Props) {
  const photo = (src: string) => getImageProps({ src, alt: "", width: 1080, height: 990, sizes: "62vw", loading: "lazy" }).props;

  return (
    <picture className="sticky top-0 flex h-dvh items-center py-4 pr-4 max-lg:hidden">
      {!theme && <source media="(prefers-color-scheme: dark)" srcSet={photo(dark).srcSet} sizes="62vw" />}
      <img {...photo(theme === "dark" ? dark : light)} alt="" className="aspect-[1.01] max-h-full w-full rounded-stage object-cover object-bottom" />
    </picture>
  );
}
