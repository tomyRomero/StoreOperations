const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// Money travels as whole cents, as the API and Stripe keep it. This is the one place it becomes "$18.50".
export function formatMoney(cents: number): string {
  return dollars.format(cents / 100);
}

const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

// For a price tag and an amount inside a sentence: whole dollars without the cents ("$75"), anything else in full ("$7.50")
export function formatMoneyBrief(cents: number): string {
  return cents % 100 === 0 ? wholeDollars.format(cents / 100) : formatMoney(cents);
}

// A price for all of a product's variants: "$18", or "From $18" when they cost different
export function startingPrice({ priceCents, maxPriceCents }: { priceCents: number; maxPriceCents: number }): string {
  return maxPriceCents > priceCents ? `From ${formatMoneyBrief(priceCents)}` : formatMoneyBrief(priceCents);
}

// A price typed into a form ("18", "18.5", "18.50") as cents, or null when it isn't a price.
// Read digit by digit, so 0.29 never becomes 28 cents through floating point.
export function parseDollars(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

// The same, or null when it's a price the API doesn't take either
export function parsePrice(text: string): number | null {
  const cents = parseDollars(text);
  return cents !== null && cents >= 1 && cents <= 10_000_000 ? cents : null;
}

// Cents as a price field's starting text: 1850 becomes "18.50"
export function dollarsText(cents: number): string {
  return (cents / 100).toFixed(2);
}

// How much a deal takes off the regular price, rounded to a whole percent: 3499 against 4499 is 22
export function percentOff(priceCents: number, regularCents: number): number {
  return regularCents > 0 ? Math.round((1 - priceCents / regularCents) * 100) : 0;
}

// What a deal takes off a product's lowest price, in percent. 0 while only its dearer variants are on sale.
export function savingOf({ priceCents, compareAtPriceCents }: { priceCents: number; compareAtPriceCents: number | null }): number {
  return compareAtPriceCents === null ? 0 : percentOff(priceCents, compareAtPriceCents);
}
