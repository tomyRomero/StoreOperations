import type { StripeElementsOptions } from "@stripe/stripe-js";
import type { Theme } from "./theme";

// Stripe's Payment Element in the store's own colors, type size and corners. It renders in Stripe's frame,
// where the page's CSS and its web font don't reach, so the tokens are read here as they are now: in the
// store's theme, light or dark. Presentation only: nothing here touches the amount or the payment.
export function stripeAppearance(theme: Theme): StripeElementsOptions["appearance"] {
  const root = getComputedStyle(document.documentElement);
  // A token holds both of its colors (light-dark); an element painted with it knows which one applies. A new
  // element each time: one that changes color may still be on its way from the last one.
  const color = (token: string) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const painted = getComputedStyle(probe).color;
    probe.remove();
    return painted;
  };

  const ink = color("--foreground");
  const field = { borderColor: color("--input"), boxShadow: "none" };
  const chosen = { borderColor: ink, boxShadow: `inset 0 0 0 1px ${ink}`, backgroundColor: color("--card"), color: ink };
  return {
    theme: theme === "dark" ? "night" : "stripe",
    variables: {
      colorPrimary: ink,
      colorBackground: color("--card"),
      colorText: ink,
      colorTextSecondary: color("--muted-foreground"),
      colorTextPlaceholder: color("--muted-foreground"),
      colorDanger: color("--destructive"),
      borderRadius: root.getPropertyValue("--field-radius"),
      fontFamily: getComputedStyle(document.body).fontFamily,
      fontSizeBase: "16px",
      spacingUnit: "4px",
    },
    rules: {
      ".Label": { fontSize: "14.5px", fontWeight: "500" },
      ".Input": { ...field, padding: "15px 14px" },
      ".Input:focus": { borderColor: color("--ring"), boxShadow: `0 0 0 1px ${color("--ring")}` },
      ".Tab": field,
      ".Tab--selected": chosen,
      ".TabIcon--selected": { fill: ink },
      ".TabLabel--selected": { color: ink },
    },
  };
}
