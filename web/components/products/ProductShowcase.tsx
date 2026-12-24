"use client";

import { useState } from "react";
import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ProductDetail } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { pageStage, ProductStage } from "./ProductStage";
import { useVariant } from "./use-variant";

type StagedPhoto = Pick<ProductDetail["photos"][number], "imageUrl" | "light" | "isCutOut">;

// The photo on show stays until the next one has loaded, then gives way to it. Those seen before are kept, so going
// back to one doesn't wait.
function StagePhoto({ photo, alt }: { photo: StagedPhoto; alt: string }) {
  const [opened, setOpened] = useState([photo]);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [shown, setShown] = useState(photo.imageUrl);
  if (!opened.some((p) => p.imageUrl === photo.imageUrl)) setOpened([...opened, photo]);
  if (shown !== photo.imageUrl && loaded.includes(photo.imageUrl)) setShown(photo.imageUrl);

  return (
    <span className="relative block h-full overflow-hidden rounded-[inherit] border bg-card">
      {opened.map(({ imageUrl, light, isCutOut }) => (
        <ProductStage
          key={imageUrl}
          imageUrl={imageUrl}
          light={light}
          isCutOut={isCutOut}
          alt={imageUrl === photo.imageUrl ? alt : ""}
          sizes="(min-width: 1024px) 740px, 100vw"
          priority
          onSettled={() => setLoaded((before) => [...before, imageUrl])}
          className={cn(
            "absolute inset-0 transition-opacity [--floor:83%] [--light-gain:1.22] lg:p-2",
            imageUrl === shown ? "duration-200 ease-out" : "opacity-0 duration-300 ease-in",
          )}
        />
      ))}
    </span>
  );
}

// The picked variant's photo in its own light, with all the others under it. Clicking it opens the picture as large
// as the screen allows.
export function ProductShowcase({ product }: { product: ProductDetail }) {
  const { name, variants } = product;
  const own = useVariant(product).variant.imageUrl ?? product.imageUrl;
  // Another variant's own photo comes with picking that one
  const photos = product.photos.filter((p) => p.imageUrl === own || !variants.some((v) => v.imageUrl === p.imageUrl));
  const [shown, setShown] = useState({ own, imageUrl: own });
  // A photo chosen from the row stays until a pick brings a different one of its own
  if (shown.own !== own) setShown({ own, imageUrl: own });
  const photo = photos.find((p) => p.imageUrl === shown.imageUrl) ?? { ...product, altText: null };
  const alt = photo.altText ?? name;

  return (
    <Dialog>
      <div className="min-w-0">
        <DialogTrigger asChild>
          <button type="button" aria-label={`Zoom in on ${name}`} className={cn("block w-full cursor-zoom-in", pageStage)}>
            <StagePhoto photo={photo} alt={alt} />
          </button>
        </DialogTrigger>

        {photos.length > 1 && (
          <ul aria-label="Photos" className="mt-3.5 flex flex-wrap gap-3">
            {photos.map((p, i) => (
              <li key={p.imageUrl} className="min-w-15 max-lg:max-w-32 max-lg:flex-1">
                <button
                  type="button"
                  onClick={() => setShown({ own, imageUrl: p.imageUrl })}
                  aria-pressed={p === photo}
                  aria-label={`Photo ${i + 1} of ${photos.length}`}
                  className="block w-full rounded-[min(var(--card-radius),16px)] border bg-card transition-colors hover:border-foreground/30 aria-pressed:border-foreground aria-pressed:ring-1 aria-pressed:ring-foreground"
                >
                  <ProductStage imageUrl={p.imageUrl} light={null} isCutOut={p.isCutOut} sizes="104px" className="h-18 w-full rounded-[inherit] p-1.5 lg:h-22.5 lg:w-25.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <DialogContent className="h-[min(90vh,900px)] max-w-[min(92vw,1100px)] grid-rows-[minmax(0,1fr)] rounded-stage p-6 sm:p-10">
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <DialogDescription className="sr-only">The picture of {name}, enlarged.</DialogDescription>
        <div className="relative">
          <Image src={photo.imageUrl} alt={alt} fill sizes="92vw" className="object-contain" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
