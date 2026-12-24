"use client";

import { useState } from "react";

// The store's accent color. Only the nonce this document was sent with works, and a refresh brings a later one,
// so the first is kept. That's also why it renders before there's an accent to show.
export function AccentStyle({ nonce, declarations }: { nonce: string | undefined; declarations: string }) {
  const [firstNonce] = useState(nonce);
  const css = declarations ? `:root[data-store-accent][data-store-accent]:not(:has([data-console])){${declarations}}` : "";
  return <style nonce={firstNonce} dangerouslySetInnerHTML={{ __html: css }} />;
}
