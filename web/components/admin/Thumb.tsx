import { ProductThumb } from "@/components/products/ProductThumb";
import { cn } from "@/lib/utils";

type Props = {
  photo: { imageUrl: string; isCutOut: boolean };
  // The picture's side in pixels
  size: number;
  className?: string;
};

// A product's picture in the console, for telling goods apart at a glance: a plain ground without the store's light,
// lit enough in dark mode for black goods to stand out
export function Thumb({ photo, size, className }: Props) {
  return (
    <span className={cn("block shrink-0 overflow-hidden rounded-[9px]", className)} style={{ width: size, height: size }}>
      <ProductThumb
        imageUrl={photo.imageUrl}
        isCutOut={photo.isCutOut}
        light={null}
        sizes={`${size}px`}
        className={cn("size-full dark:bg-radial dark:from-[#5a6070] dark:to-[#343945]", photo.isCutOut ? "p-[6%]" : "p-0")}
      />
    </span>
  );
}
