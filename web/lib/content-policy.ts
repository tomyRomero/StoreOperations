// Carries the nonce from proxy.ts to the page
export const nonceHeader = "x-nonce";

// Where Stripe's card form loads from (docs.stripe.com/security/guide). Its frames run under Stripe's own policy.
const stripeScripts = "https://js.stripe.com https://*.js.stripe.com";

export function contentPolicy(nonce: string): string {
  // React's error overlay uses eval and Next's dev tools add their own styles
  const development = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${stripeScripts}${development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // The style attributes pages are rendered with, such as a product's glow, can't carry a nonce
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self' https://api.stripe.com",
    `frame-src 'self' ${stripeScripts} https://hooks.stripe.com`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    // Only the console's preview shows the store in a frame
    "frame-ancestors 'self'",
  ].join("; ");
}
