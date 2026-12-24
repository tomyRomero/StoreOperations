"use client";

import { Button } from "@/components/ui/button";
import { Message } from "./Message";

type Props = {
  title?: string;
  heading?: React.ComponentProps<typeof Message>["heading"];
  children?: React.ReactNode;
  // Renders the part of the page that failed again (an error boundary's reset)
  onRetry?: () => void;
  className?: string;
};

// Something failed: say so plainly and offer to try again. Details stay in the server's logs.
export function ErrorState({ title = "Something went wrong", heading, children, onRetry, className }: Props) {
  return (
    <Message
      role="alert"
      title={title}
      heading={heading}
      className={className}
      action={onRetry && <Button onClick={onRetry} className="h-(--field-height) px-6 text-(length:--field-text)">Try again</Button>}
    >
      {children ?? "We couldn't load this. It's usually temporary, so please try again in a moment."}
    </Message>
  );
}
