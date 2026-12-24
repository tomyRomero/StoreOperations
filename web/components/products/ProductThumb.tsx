import { cn } from "@/lib/utils";
import { ProductStage } from "./ProductStage";

type Props = {
  imageUrl: string;
  light: string | null;
  isCutOut: boolean;
  sizes: string;
  // The thumbnail's size and corners, such as "size-23 rounded-[min(var(--card-radius),18px)]"
  className?: string;
};

// A product beside its name in a list. Decorative there: the name says what it is.
export function ProductThumb({ className, ...photo }: Props) {
  return <ProductStage {...photo} className={cn("shrink-0 bg-surface-3 p-1 dark:bg-chip [--floor:80%] [--light-gain:1.5]", className)} />;
}
