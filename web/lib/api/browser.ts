import createClient from "openapi-fetch";
import type { paths } from "./schema";

// After a save in the console the store's pages show it at once, and not when their answers run out. If this doesn't
// get through, they still do within a minute.
const letGoOfKeptAnswers = () => fetch("/kept-answers", { method: "DELETE" }).catch(() => {});

// Calls the API from the browser through this site's own /api/*, which Next passes on to the API.
// The session cookie comes along by itself, and there's no cross-site setup to secure.
// A lost connection is an empty answer too, which problemMessage reads as "We couldn't reach the store". If it
// threw, a form would never stop its spinner.
export const api = createClient<paths>({
  baseUrl: "",
  fetch: async (request) => {
    try {
      const response = await fetch(request);
      // The body can be cut off too, so it has to be here in full
      await response.clone().arrayBuffer();
      if (response.ok && request.method !== "GET" && new URL(request.url).pathname.startsWith("/api/admin/")) await letGoOfKeptAnswers();
      return response;
    } catch {
      return new Response(null, { status: 503 });
    }
  },
});
