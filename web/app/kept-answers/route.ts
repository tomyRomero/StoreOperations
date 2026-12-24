import { revalidateTag } from "next/cache";
import { publicAnswers } from "@/lib/api/server";
import { getCurrentUser } from "@/lib/session";

// The console calls this after each save (lib/api/browser.ts), so the next page asks the API again
export async function DELETE() {
  if (!(await getCurrentUser())?.isAdmin) return new Response(null, { status: 403 });
  revalidateTag(publicAnswers, { expire: 0 });
  return new Response(null, { status: 204 });
}
