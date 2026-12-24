"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { SkeletonLine } from "../ui/skeleton";
import { cn } from "@/lib/utils";

type StepProps = {
  number: 1 | 2;
  title: string;
  state: "open" | "done" | "ahead";
  // Back to a finished step
  changeHref?: string;
  children?: React.ReactNode;
};

function CheckoutStep({ number, title, state, changeHref, children }: StepProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  // Finishing a step, or going back to one, brings the next page: its open step takes the focus
  useEffect(() => {
    if (state === "open") heading.current?.focus({ preventScroll: true });
  }, [state]);

  return (
    <section aria-labelledby={`step-${number}`} className="border-t py-6">
      <div className="flex min-h-9 items-center gap-3.5">
        <span
          aria-hidden
          className={cn(
            "grid size-7.5 shrink-0 place-items-center rounded-full text-[15px] font-medium tabular-nums",
            state === "ahead" ? "bg-surface-3 text-muted-foreground" : "bg-primary text-primary-foreground",
          )}
        >
          {state === "done" ? <Check className="size-4" strokeWidth={2.6} /> : number}
        </span>
        <h2 ref={heading} id={`step-${number}`} tabIndex={-1} className={cn("text-[23px] font-semibold tracking-[-0.025em] outline-none", state === "ahead" && "text-muted-foreground")}>
          {title}
          {state === "done" && <span className="sr-only"> (done)</span>}
        </h2>
        {changeHref && (
          <Link href={changeHref} className="ml-auto py-2 text-[15px] font-medium underline underline-offset-3">
            Change<span className="sr-only"> {title.toLowerCase()}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

// Checkout's first step, open: where the order goes. Payment waits below it.
export function DeliveryStep({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CheckoutStep number={1} title="Where it goes" state="open">
        <p className="mb-5 mt-1.5 text-[15px] text-muted-foreground sm:ml-11">We ship within the United States.</p>
        {children}
      </CheckoutStep>
      <CheckoutStep number={2} title="Payment" state="ahead" />
    </>
  );
}

// The second step, with the first one folded to what was chosen in it, once that is known
export function PaymentStep({ goesTo = ["", ""], changeHref, note, children }: { goesTo?: string[]; changeHref?: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <CheckoutStep number={1} title="Where it goes" state="done" changeHref={changeHref}>
        <div className="mt-1 text-muted-foreground [overflow-wrap:anywhere] sm:ml-11">
          {goesTo.map((line, i) => (line ? <p key={i}>{line}</p> : <SkeletonLine key={i} className="w-52" />))}
          {note && <p className="mt-2.5 text-[15px]">{note}</p>}
        </div>
      </CheckoutStep>
      <CheckoutStep number={2} title="Payment" state="open">
        <div className="mt-5">{children}</div>
      </CheckoutStep>
    </>
  );
}
