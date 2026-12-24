"use client";

import { useState } from "react";
import Link from "next/link";
import { Message } from "../shared/Message";
import { Button } from "../ui/button";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import { FormAlert } from "./FormAlert";

// Leaves the newsletter only when the visitor presses the button: link scanners open the email's
// links (and some run their scripts), and must never unsubscribe anyone by doing so.
export function Unsubscribe({ token, storeName }: { token: string; storeName: string }) {
  const [state, setState] = useState<"ready" | "sending" | "done">("ready");
  const [problem, setProblem] = useState<string | null>(null);

  const unsubscribe = async () => {
    setState("sending");
    setProblem(null);
    const { error, response } = await api.POST("/api/newsletter/unsubscribe/{token}", { params: { path: { token } } });
    if (!response.ok) {
      setState("ready");
      setProblem(problemMessage(error));
      return;
    }
    setState("done");
  };

  return (
    <div role="status">
      {state === "done" ? (
        <Message
          heading="h1"
          title="You're unsubscribed"
          action={
            <Button asChild size="pill">
              <Link href="/products">Keep shopping</Link>
            </Button>
          }
        >
          You won&apos;t get any more newsletters from us.
        </Message>
      ) : (
        <Message
          heading="h1"
          title={`Leave the ${storeName} newsletter?`}
          action={
            <div className="grid justify-items-center gap-4">
              {problem && <FormAlert>{problem}</FormAlert>}
              <Button size="pill" onClick={unsubscribe} loading={state === "sending"}>
                Unsubscribe
              </Button>
            </div>
          }
        >
          You&apos;ll stop getting our newsletter. Emails about your orders still arrive as usual.
        </Message>
      )}
    </div>
  );
}
