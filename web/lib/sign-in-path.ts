// The sign-in page, with where to go back to afterwards
export function signInPath(returnTo: string): string {
  return `/sign-in?callbackUrl=${encodeURIComponent(returnTo)}`;
}

const anySite = "https://store.invalid";

// Only paths on this site, so a crafted link can't send someone elsewhere after they sign in. Parsed first, as
// browsers drop tabs and new lines and read a backslash as a slash.
export function safeReturnPath(value: string | null | undefined): string {
  if (!value?.startsWith("/") || !URL.canParse(value, anySite)) return "/";
  const url = new URL(value, anySite);
  const path = `${url.pathname}${url.search}${url.hash}`;
  return url.origin === anySite && !path.startsWith("//") ? path : "/";
}

// This page's address with its query (/products?q=lamp), for coming back to it after signing in
export function currentPath(pathname: string, searchParams: { toString(): string }): string {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}
