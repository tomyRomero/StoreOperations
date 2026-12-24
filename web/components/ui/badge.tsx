import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Small labels beside a name: a role, a deal, an archived product. An order's status has its own.
const badgeVariants = cva(
  "inline-flex items-center h-6 shrink-0 gap-1 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium tracking-normal [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        neutral: "bg-muted text-foreground",
        accent: "bg-accent-subtle text-accent-ink",
        sale: "bg-sale-subtle text-sale",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
