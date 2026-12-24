"use client";

import { PageError } from "@/components/shared/PageError";

export default function CheckoutError(props: React.ComponentProps<typeof PageError>) {
  return (
    <div className="container py-16">
      <PageError {...props} />
    </div>
  );
}
