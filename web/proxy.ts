import { NextResponse, type NextRequest } from "next/server";
import { sessionCookie } from "./lib/api/config";
import { contentPolicy, nonceHeader } from "./lib/content-policy";
import { draftHeader } from "./lib/storefront-draft";

// Pages that need an account
const signedInOnly = ["/account", "/admin"];

export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  // A form sent before its script loaded. Nothing here reads what was posted, so the page is shown again, and a
  // reload doesn't send it twice.
  if (request.method === "POST") return NextResponse.redirect(request.nextUrl, 303);

  // A smoother experience only: signed-out visitors go straight to sign-in instead of a page that would
  // fail. It only looks for the cookie. The API decides who is really signed in, and the admin layout
  // checks the role.
  if (signedInOnly.some((path) => pathname === path || pathname.startsWith(`${path}/`)) && !request.cookies.has(sessionCookie)) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(signIn);
  }

  // The Theme and brand preview: its unsaved values arrive as ?draft= and reach the pages as a header,
  // which they honor only for an admin. A header sent from outside is dropped, and so is a draft outside the
  // console's own frame: a link could put any words on this site.
  const headers = new Headers(request.headers);
  headers.delete(draftHeader);
  const draft = searchParams.get("draft");
  const inOwnFrame = request.headers.get("sec-fetch-dest") === "iframe" && request.headers.get("sec-fetch-site") === "same-origin";
  if (draft && inOwnFrame) headers.set(draftHeader, draft);

  // Next puts the nonce it finds in the request's policy on its own scripts
  const nonce = btoa(crypto.randomUUID());
  const policy = contentPolicy(nonce);
  headers.set(nonceHeader, nonce);
  headers.set("content-security-policy", policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

export const config = {
  // Every page: one left out would show a draft header sent from outside
  matcher: ["/((?!api/|_next/static/|_next/image).*)"],
};
