"use client";

import "./globals.css";
import { DemoWaking } from "@/components/demo/DemoWaking";
import { Button } from "@/components/ui/button";
import { parseTheme, themeCookie } from "@/lib/theme";
import { storeThemeCookie } from "@/lib/themes";
import { wakingDigest } from "@/lib/waking-digest";
import { fontVariables } from "./fonts";

// Shown in place of the whole site when even the root layout fails, which in practice means the API
// can't be reached. It brings its own document, styles and fonts because the root layout didn't render, and
// names no store because the name is in the settings.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  // Only ever rendered in the browser, so its cookies can be read here
  const cookie = (name: string) => new RegExp(`(?:^|; )${name}=(\\w+)`).exec(document.cookie)?.[1];
  const theme = parseTheme(cookie(themeCookie));

  return (
    <html lang="en" className={fontVariables} data-theme={theme} data-store-theme={cookie(storeThemeCookie)}>
      <body className="flex min-h-screen flex-col">
        {error.digest === wakingDigest ? (
          <DemoWaking theme={theme} retry={retry} />
        ) : (
          <>
            <title>We&apos;ll be right back</title>
            <main className="flex flex-1 items-center justify-center px-6 pb-16">
              <div role="alert" className="grid max-w-md justify-items-center gap-4 text-center">
                <h1 className="text-h1">We&apos;ll be right back</h1>
                <p className="text-pretty text-[17px] text-muted-foreground">The store isn&apos;t answering right now. It&apos;s usually brief, so try again in a minute.</p>
                <Button size="pill" className="mt-2" onClick={() => retry()}>
                  Try again
                </Button>
                {error.digest && <p className="text-sm text-muted-foreground">Reference: {error.digest}</p>}
              </div>
            </main>
          </>
        )}
      </body>
    </html>
  );
}
