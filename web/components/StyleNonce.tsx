"use client";

import { setNonce } from "get-nonce";

// Dialogs and menus add a <style> while they're open, which needs the nonce this document was sent with. A
// page loaded in place brings a later one, so it's read from the document's own scripts.
if (typeof document !== "undefined") {
  const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
  if (nonce) setNonce(nonce);
}

// Rendered by the root layout, so this has run before anything opens
export function StyleNonce() {
  return null;
}
