import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

// A page about something that doesn't exist answers 404, which has to be known before its loading state goes out.
// Moving there within the site has no status code to get right, so nothing waits for the answer then.
export async function requireOnLoad(exists: () => Promise<unknown>) {
  if ((await headers()).get("sec-fetch-dest") === "empty") return;
  if (!(await exists())) notFound();
}
