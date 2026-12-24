import "server-only";
import createClient from "openapi-fetch";
import { cookies, headers } from "next/headers";
import { wakingDigest } from "../waking-digest";
import { apiUrl, isDemo } from "./config";
import type { paths } from "./schema";

// Past this a page gives up on the API and says so, instead of leaving the visitor waiting
const longestWait = isDemo ? 3_000 : 10_000;

// In the demo no answer means that the API or its database is still starting, and the error pages say so
async function orWaking(ask: () => Promise<Response>): Promise<Response> {
  if (!isDemo) return ask();
  const response = await ask().catch(() => null);
  if (response && ![502, 503, 504].includes(response.status)) return response;
  throw Object.assign(new Error("The demo is waking up"), { digest: wakingDigest });
}

// Calls the API from Server Components as the visitor: their session cookie goes along, and so does
// their address, so the API's checks, rate limits and logs see the visitor rather than this server.
export function serverApi() {
  return createClient<paths>({
    baseUrl: apiUrl,
    // Next's request APIs are async, so the visitor's cookie and address are read as each call goes out
    fetch: async (request) => {
      const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
      const cookie = cookieStore.toString();
      const forwardedFor = requestHeaders.get("x-forwarded-for");
      if (cookie) request.headers.set("cookie", cookie);
      if (forwardedFor) request.headers.set("x-forwarded-for", forwardedFor);

      // Answers depend on who is asking and on live stock and prices, so none are kept
      return orWaking(() => fetch(request, { cache: "no-store", signal: AbortSignal.timeout(longestWait) }));
    },
  });
}

// The console lets go of these answers after a save (app/kept-answers/route.ts). An order can't: Stripe tells the
// API about it, not this site. So "Only 2 left" can be a minute behind.
export const publicAnswers = "public-answers";
const keptSeconds = 60;

// What every visitor sees alike: asked for as nobody in particular, then kept and shared
export const publicApi = createClient<paths>({
  baseUrl: apiUrl,
  // By the address, not the Request: that makes the second call the same as Next's own refresh, which has no time limit
  fetch: async ({ url }) => {
    const kept = await orWaking(() => fetch(url, { next: { revalidate: keptSeconds, tags: [publicAnswers] }, signal: AbortSignal.timeout(longestWait) }));
    const age = Date.now() - Date.parse(kept.headers.get("date") ?? "");
    if (!(age > keptSeconds * 1000)) return kept;

    // Next gives out an answer past its time once more, however old, while it asks for the next one. After a quiet
    // night that would be yesterday's price, so it's only for when the API doesn't answer in time.
    const fresh = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(3_000) }).catch(() => kept);
    return fresh.status >= 500 ? kept : fresh;
  },
});
