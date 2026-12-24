// The site's public address, for link previews and what search engines read. A live store that hasn't set it
// goes without: a guess would send search engines elsewhere.
const address = process.env.SITE_URL || (process.env.NODE_ENV === "production" ? undefined : "http://localhost:3200");

export const siteUrl = address ? new URL(address) : undefined;
