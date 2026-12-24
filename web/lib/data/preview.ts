import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getCurrentUser } from "../session";
import { decodeDraft, draftHeader, type StorefrontDraft } from "../storefront-draft";
import { parseTheme, themeCookie, type Theme } from "../theme";

// The unsaved storefront the Theme and brand preview asked for. Only an admin's request gets it; anyone
// else sees the published store.
export const getPreviewDraft = cache(async (): Promise<StorefrontDraft | null> => {
  const draft = decodeDraft((await headers()).get(draftHeader));
  if (!draft) return null;
  return (await getCurrentUser())?.isAdmin ? draft : null;
});

// Light or dark, as far as the server knows: what the preview asks for, or what the visitor picked. Undefined while
// the page follows their device.
export async function getPageTheme(): Promise<Theme | undefined> {
  return (await getPreviewDraft())?.mode ?? parseTheme((await cookies()).get(themeCookie)?.value);
}
