"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { toast } from "../ui/use-toast";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";

// One field, so it's checked by hand: the form libraries the other forms use would add about 30 KB to
// every page, since the footer is on every page. The API checks the address again.
function emailProblem(value: string): string | null {
  const email = value.trim();
  if (!email) return "Enter your email";
  if (email.length > 256 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter an email address";
  return null;
}

// The API answers the same way whether or not the address was already on the list, so this form
// can't be used to find out who subscribes. The address gets an email saying it's subscribed,
// with a link to leave.
export function SubscribeForm() {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = emailProblem(email);
    setProblem(found);
    if (found) {
      field.current?.focus();
      return;
    }

    setSending(true);
    const { error, response } = await api.POST("/api/newsletter", { body: { email: email.trim() } });
    setSending(false);

    if (!response.ok) {
      toast({ title: "Couldn't subscribe you", description: problemMessage(error), variant: "destructive" });
      return;
    }
    toast({ variant: "success", title: "Thanks for subscribing", description: "We've emailed you to confirm." });
    setSubscribed(true);
    setEmail("");
  };

  const inputId = `${id}-email`;
  const messageId = `${id}-message`;

  if (subscribed) {
    return (
      <p role="status" className="flex min-h-13 items-center gap-2 font-medium text-success">
        <CircleCheck className="size-5" aria-hidden />
        You&apos;re subscribed. Check your inbox.
      </p>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-2">
      <label htmlFor={inputId} className="sr-only">
        Email
      </label>
      <div className="flex gap-2">
        <Input
          ref={field}
          id={inputId}
          type="email"
          autoComplete="email"
          placeholder="Email for new things"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? messageId : undefined}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="glass" size="pill" loading={sending}>
          Sign up
        </Button>
      </div>
      {problem && (
        <p id={messageId} className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
