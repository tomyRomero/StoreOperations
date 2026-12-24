"use client";

import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/use-toast";
import { api } from "./api/browser";
import { problemMessage } from "./api/problems";

// Signs out with the API (it clears the cookie), then re-renders the page as a signed-out visitor
export function useSignOut() {
  const router = useRouter();
  return async (goTo = "/") => {
    const { error, response } = await api.POST("/api/auth/logout");
    if (!response.ok) {
      toast({ title: "You're still signed in", description: problemMessage(error), variant: "destructive" });
      return;
    }
    router.push(goTo);
    router.refresh();
  };
}
