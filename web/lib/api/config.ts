// Where the .NET API listens. The browser never uses it: it calls this site's /api/*, which Next
// passes on to this address (next.config.mjs). Server code calls it directly.
export const apiUrl = process.env.API_URL ?? "http://localhost:5200";

// Whether this is the public demo. The API's own setting has the same name and decides everything a visitor may do
// (settings.demo). This one is for what the site has to know without the API, and is read as .NET reads it: "True" counts.
export const isDemo = process.env.Demo__Enabled?.trim().toLowerCase() === "true";

// The API's sign-in cookie. Next only checks that it's there (proxy.ts); only the API can read it.
export const sessionCookie = "storeops_session";
