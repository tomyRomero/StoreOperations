import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

// Ink primary actions, a hairline around quiet ones. Pills on the storefront, compact and squarer in the console
// (--button-radius, --button-height). Focus uses the site-wide ring.
const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-button text-[15px] font-medium transition-colors duration-[120ms] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none not-aria-busy:aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        // The one thing a console page is for: save, ship
        action: "bg-action text-white hover:bg-action-hover",
        outline: "border border-foreground/18 bg-card text-foreground hover:bg-muted",
        secondary: "bg-muted text-foreground hover:bg-border",
        // Beside a primary action on the storefront, over a picture or the page
        glass: "border bg-glass text-foreground backdrop-blur-lg hover:bg-foreground/9",
        ghost: "text-foreground hover:bg-muted",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "h-auto! px-0! text-accent underline-offset-4 hover:underline",
      },
      size: {
        default: "h-(--button-height) px-3.5",
        sm: "h-9 px-3 text-sm phone:h-11",
        lg: "h-12 px-6 text-base",
        // The storefront's main actions
        pill: "h-13 px-6.5 text-base font-medium",
        icon: "size-(--button-height)",
        "icon-sm": "size-9 phone:size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    // Renders its child (a Link) with the button's look instead of a <button>
    asChild?: boolean
    // Shows a spinner, keeps the button's width and blocks repeat clicks
    loading?: boolean
  }

function Button({ className, variant, size, asChild = false, loading = false, onClick, children, ...props }: ButtonProps) {
  if (asChild) {
    return (
      <Slot className={cn(buttonVariants({ variant, size, className }))} onClick={onClick} {...props}>
        {children}
      </Slot>
    );
  }

  // Not the disabled attribute: that drops the focus of whoever just pressed it
  const blocked = loading || props["aria-disabled"];

  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
      aria-busy={loading || undefined}
      aria-disabled={blocked}
      onClick={blocked ? (event) => event.preventDefault() : onClick}
    >
      {loading ? (
        <>
          <span className="inline-flex items-center gap-2 opacity-0">{children}</span>
          <LoaderCircle className="absolute animate-spin" aria-hidden />
        </>
      ) : (
        children
      )}
    </button>
  );
}

export { Button, buttonVariants };
