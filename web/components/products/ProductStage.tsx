import Image from "next/image";
import { cn } from "@/lib/utils";

type Props = {
  imageUrl: string;
  // The color of the light it stands in, for a cut-out. Without one it stands on the plain card.
  light: string | null;
  isCutOut: boolean;
  // Said for the picture where nothing beside it does
  alt?: string;
  // The next/image sizes hint for where the stage is used
  sizes: string;
  // Above the fold: fetched straight away, ahead of the page's other images
  priority?: boolean;
  // Once the picture can be shown, or can't be loaded
  onSettled?: () => void;
  // The stage's size and corners: "aspect-square rounded-card". Padding is room around a cut-out; a photograph ignores it
  className?: string;
};

// The stage on a product's own page
export const pageStage = "h-95 rounded-[min(var(--stage-radius),24px)] md:h-130 lg:h-[max(520px,min(612px,100svh-230px))] lg:rounded-stage";

// A cut-out stands in its light, whole; a photograph fills the frame. Inside a .group, hovering brings the
// light up and lifts the product.
export function ProductStage({ imageUrl, light, isCutOut, alt = "", sizes, priority = false, onSettled, className }: Props) {
  const loading = { sizes, loading: priority ? "eager" : "lazy", fetchPriority: priority ? "high" : "auto", onLoad: onSettled, onError: onSettled } as const;
  const eases = "transition duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]";

  if (!isCutOut) {
    return (
      <span className={cn("relative block overflow-hidden", className)}>
        <Image src={imageUrl} alt={alt} fill {...loading} className={cn("object-cover group-hover:scale-[1.03]", eases)} />
      </span>
    );
  }

  return (
    <span className={cn("relative isolate block overflow-hidden", className)}>
      {light && (
        <span
          aria-hidden
          className="product-light absolute -inset-[12%] -z-10 opacity-85 transition duration-400 group-hover:scale-110 group-hover:opacity-100"
          style={{ "--light": light } as React.CSSProperties}
        />
      )}
      <span className={cn("relative block size-full group-hover:-translate-y-1.5 group-hover:scale-[1.02]", eases)}>
        <Image src={imageUrl} alt={alt} fill {...loading} className="object-contain" />
      </span>
    </span>
  );
}
