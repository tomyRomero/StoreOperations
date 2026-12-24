import type { Carrier, OrderStatus, PostalAddress, StoreSettings } from "./api/types";
import { formatMoney, formatMoneyBrief } from "./money";

// How the API's values read on a page. Money has its own file (money.ts).

// "Sep 30, 2026" for a moment the API sends in UTC, on the store's calendar (its time zone from /api/store)
export function formatDate(utc: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone }).format(new Date(utc));
}

// A moment beside others on the store's calendar: "Today, 8:05 am", "Mon, 4:12 pm" within the last week, else "Dec 3"
// ("Dec 3, 2025" in another year)
export function formatMoment(utc: string, timeZone: string, now: Date): string {
  const when = new Date(utc);
  const day = storeDay(utc, timeZone);
  const daysAgo = (Date.parse(storeDay(now, timeZone)) - Date.parse(day)) / 86_400_000;
  if (daysAgo >= 7) {
    const year = day.slice(0, 4) === storeDay(now, timeZone).slice(0, 4) ? undefined : "numeric";
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year, timeZone }).format(when);
  }
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(when).toLowerCase();
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(when);
  return `${daysAgo === 0 ? "Today" : daysAgo === 1 ? "Yesterday" : weekday}, ${time}`;
}

// A date without a time (an estimated delivery day) is already a calendar day: shown as written
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

// The store's calendar day of a moment, as "2026-09-30"
export function storeDay(utc: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(utc));
}

// A calendar day beside others: "Mon, Dec 21", with its year when that isn't today's
export function formatWeekday(day: string, today: string): string {
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric";
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year, timeZone: "UTC" }).format(new Date(day));
}

// Also an address on its way to the API, which can leave out what's optional
type AddressParts = Pick<PostalAddress, "recipientName" | "line1" | "city"> & Partial<PostalAddress>;

export function addressLines(address: AddressParts): string[] {
  const cityLine = [address.city, [address.state, address.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [address.line1, address.line2, cityLine].filter((line): line is string => Boolean(line));
}

// One line, for a dropdown or a summary: "Ada Lovelace, 1 Main St, Springfield, IL 62701"
export function addressOneLine(address: AddressParts): string {
  return [address.recipientName, ...addressLines(address)].join(", ");
}

const statusLabels: Record<OrderStatus, string> = {
  pending: "Preparing to ship",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export function orderStatusLabel(status: OrderStatus): string {
  return statusLabels[status];
}

// A username where a person is meant: "mara" reads "Mara"
export function personName(username: string): string {
  return username.charAt(0).toUpperCase() + username.slice(1);
}

// "1 order", "1,482 orders"
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

// How many a search or a filter found: "1 product matches", "3 products match"
export function matches(n: number, one: string): string {
  return `${plural(n, one)} ${n === 1 ? "matches" : "match"}`;
}

const carrierNames: Record<Carrier, string> = {
  ups: "UPS",
  usps: "USPS",
  fedex: "FedEx",
  dhl: "DHL",
  other: "Another carrier",
};

export function carrierName(carrier: Carrier): string {
  return carrierNames[carrier];
}

// The store's policies in one line each, from Store settings, so no page promises more than checkout
// and the returns desk deliver

export function shippingSummary(settings: Pick<StoreSettings, "shippingFlatRateCents" | "freeShippingThresholdCents">): string {
  if (settings.freeShippingThresholdCents !== null) {
    return settings.shippingFlatRateCents === 0
      ? "Free shipping on every order"
      : `Free shipping on orders from ${formatMoneyBrief(settings.freeShippingThresholdCents)}`;
  }
  return settings.shippingFlatRateCents === 0 ? "Free shipping on every order" : `${formatMoneyBrief(settings.shippingFlatRateCents)} flat-rate shipping`;
}

// The same promise under a heading: "Free shipping from $75", "$8 on anything smaller."
export function shippingOffer(settings: Pick<StoreSettings, "shippingFlatRateCents" | "freeShippingThresholdCents">): { title: string; text: string } {
  const flat = settings.shippingFlatRateCents;
  const free = settings.freeShippingThresholdCents;
  if (flat === 0 || free === 0) return { title: "Free shipping", text: "On every order, whatever its size." };
  if (free === null) return { title: `${formatMoneyBrief(flat)} shipping`, text: "One price, however much you buy." };
  return { title: `Free shipping from ${formatMoneyBrief(free)}`, text: `${formatMoneyBrief(flat)} on anything smaller.` };
}

// How soon an order is on its way: "the same day", "within a day", "within 3 days"
export function dispatchTime(days: number): string {
  return days === 0 ? "the same day" : days === 1 ? "within a day" : `within ${days} days`;
}

export function returnsSummary({ returnPolicy, returnWindowDays: days }: Pick<StoreSettings, "returnPolicy" | "returnWindowDays">): string {
  if (returnPolicy === "no_returns") return "All sales are final";
  const what = returnPolicy === "refunds" ? "Refunds" : "Exchanges";
  return days ? `${what} within ${plural(days, "day")}` : `${what} accepted`;
}

// The same promise under a heading: "30 days to change your mind", "Send it back for a refund."
export function returnsOffer({ returnPolicy, returnWindowDays: days }: Pick<StoreSettings, "returnPolicy" | "returnWindowDays">): { title: string; text: string } {
  if (returnPolicy === "no_returns") return { title: "Final sale", text: "All sales are final." };
  return {
    title: days ? `${plural(days, "day")} to change your mind` : "You can change your mind",
    text: returnPolicy === "refunds" ? "Send it back for a refund." : "Send it back and swap it for something else.",
  };
}
