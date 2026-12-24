import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signInPath } from "./sign-in-path";
import { sessionCookie } from "./api/config";
import { required } from "./api/answers";
import { serverApi } from "./api/server";
import type { CurrentUser } from "./api/types";

// Who is signed in, asked once per request: React's cache shares the answer between the layout and the page.
// The API checks the cookie, so an expired or signed-out session is simply null.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!(await cookies()).has(sessionCookie)) return null;
  const answer = serverApi().GET("/api/auth/me");
  return (await answer).response.status === 401 ? null : required(answer);
});

// For pages that need an account: sends signed-out visitors to sign in, then back here
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(signInPath(returnTo));
  return user;
}
