"use client";

import { LoaderCircle } from "lucide-react";
import { StoreOpsMark } from "@/components/brand/StoreOpsMark";
import { FormHeading } from "@/components/forms/FormHeading";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/lib/theme";
import { useWaking } from "@/lib/waking";
import scene from "./waking.webp";
import sceneDark from "./waking-dark.webp";

// The whole page while the demo starts, laid out as the sign in page. Its picture comes with the site, because the
// store's own come from the API.
export function DemoWaking({ theme, retry }: { theme: Theme | undefined; retry: () => void }) {
  const { waking, tryAgain } = useWaking(retry);
  const title = waking ? "The demo is waking up" : "The demo didn't wake up";

  return (
    <div className="grid min-h-dvh grid-rows-[auto_auto_1fr] lg:grid-cols-[minmax(29rem,38fr)_minmax(0,62fr)] lg:grid-rows-[auto_1fr]">
      <title>{title}</title>
      <header className="container flex h-18 items-center gap-2.5">
        <StoreOpsMark />
        <span className="text-[19px]/[1.15] font-semibold tracking-[-0.03em]">StoreOps</span>
      </header>
      <picture className="px-5 lg:sticky lg:top-0 lg:row-span-2 lg:flex lg:h-dvh lg:items-center lg:py-4 lg:pl-0 lg:pr-4">
        {!theme && <source media="(prefers-color-scheme: dark)" srcSet={sceneDark.src} />}
        <img
          src={(theme === "dark" ? sceneDark : scene).src}
          alt=""
          className="aspect-4/3 max-h-full w-full rounded-stage bg-muted object-cover object-bottom lg:aspect-[1.01]"
        />
      </picture>
      <main className="container flex justify-center pb-14 pt-8 lg:items-center lg:pb-18">
        <div role="alert" className="grid w-full max-w-105 content-start gap-6">
          <FormHeading title={title}>StoreOps is an online store and the console behind it, here as a demo.</FormHeading>
          {waking ? (
            <p className="flex gap-3 text-pretty text-[15px] text-muted-foreground">
              <LoaderCircle className="mt-0.5 size-4.5 shrink-0 animate-spin" aria-hidden />
              It sleeps while nobody is here, and takes a minute or two to start. This page opens by itself.
            </p>
          ) : (
            <>
              <p className="text-pretty text-[15px] text-muted-foreground">It usually takes a minute or two. Please try again in a moment.</p>
              <Button size="pill" className="justify-self-start" onClick={tryAgain}>
                Try again
              </Button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
