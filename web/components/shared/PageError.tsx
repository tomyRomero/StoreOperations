"use client";

import { wakingDigest } from "@/lib/waking-digest";
import { ErrorState } from "./ErrorState";

// The reference matches the server's log entry, for a visitor who contacts us about it
export function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  // A demo that is still starting has one page for the whole site (app/global-error.tsx)
  if (error.digest === wakingDigest) throw error;

  return (
    <ErrorState title="This page didn't load" heading="h1" onRetry={() => retry()}>
      <title>This page didn&apos;t load</title>
      It&apos;s usually temporary, so please try again in a moment.
      {error.digest && <span className="mt-1 block text-sm">Reference: {error.digest}</span>}
    </ErrorState>
  );
}
