import type { FilterChoices, ProductSort } from "./api/types";
import { formatMoneyBrief, parseDollars } from "./money";
import { firstValue, pageNumber, searchText, type SearchParams } from "./paging";

// The product list's state, read from its address:
// /products?q=lamp&category=2&option=Color:Oat&fact=Material:Wool&sale=1&inStock=1&min=5&max=30&sort=price-asc&page=2
// Links are shareable, back and forward work, and a refresh keeps the view.

export type ProductFilters = {
  q: string;
  categoryIds: number[];
  // Each a name and a value, "Color:Oat", as the API takes them
  options: string[];
  facts: string[];
  onSale: boolean;
  inStock: boolean;
  // Typed in dollars, sent to the API in cents
  minCents: number | null;
  maxCents: number | null;
  sort: SortOption;
  page: number;
};

// The sort as it reads in the address, and what the API calls it
export const sortOptions = {
  newest: { label: "Newest", api: "newest" },
  "price-asc": { label: "Price: low to high", api: "cheapest" },
  "price-desc": { label: "Price: high to low", api: "priciest" },
} as const satisfies Record<string, { label: string; api: ProductSort }>;

export type SortOption = keyof typeof sortOptions;

function all(value: string | string[] | undefined): string[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

// The most of each the API takes
const mostValues = 50;

// Without JavaScript, a color's circle sends all of its values at once, one to a line
function namedValues(value: string | string[] | undefined): string[] {
  return [...new Set(all(value).flatMap((lines) => lines.split(/\r?\n/)).filter((pair) => /^[^:]+:./.test(pair)))].slice(0, mostValues);
}

// Anything that doesn't parse is ignored rather than refused, so an edited address still shows products
export function parseProductFilters(params: SearchParams): ProductFilters {
  const sort = firstValue(params.sort);
  const ids = all(params.category).filter((id) => /^\d{1,9}$/.test(id)).map(Number);

  return {
    q: searchText(params.q),
    categoryIds: [...new Set(ids)],
    options: namedValues(params.option),
    facts: namedValues(params.fact),
    onSale: firstValue(params.sale) === "1",
    inStock: firstValue(params.inStock) === "1",
    minCents: parseDollars(firstValue(params.min) ?? ""),
    maxCents: parseDollars(firstValue(params.max) ?? ""),
    sort: sort && sort in sortOptions ? (sort as SortOption) : "newest",
    page: pageNumber(params.page),
  };
}

// The address for these filters. Defaults are left out, so every view has one address.
export function productFiltersHref(filters: ProductFilters): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  for (const id of filters.categoryIds) query.append("category", String(id));
  for (const option of filters.options) query.append("option", option);
  for (const fact of filters.facts) query.append("fact", fact);
  if (filters.onSale) query.set("sale", "1");
  if (filters.inStock) query.set("inStock", "1");
  if (filters.minCents !== null) query.set("min", dollars(filters.minCents));
  if (filters.maxCents !== null) query.set("max", dollars(filters.maxCents));
  if (filters.sort !== "newest") query.set("sort", filters.sort);
  if (filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `/products?${text}` : "/products";
}

// The address search engines keep. Sorting, searching and narrowing only show a category's products again, so
// those point at the category, or at the whole shop.
export function canonicalProductsHref(filters: ProductFilters): string {
  const list: ProductFilters = {
    ...clearedFilters(filters),
    q: "",
    sort: "newest",
    categoryIds: filters.categoryIds.length === 1 ? filters.categoryIds : [],
    onSale: filters.onSale && filters.categoryIds.length === 0,
  };
  const href = productFiltersHref(filters);
  return href === productFiltersHref({ ...list, page: filters.page }) ? href : productFiltersHref(list);
}

// Whole dollars without decimals: 500 cents is "5", 750 is "7.50"
function dollars(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

// The same categories, search and sort with every filter taken off, back on page 1
export function clearedFilters(filters: ProductFilters): ProductFilters {
  return { ...filters, options: [], facts: [], onSale: false, inStock: false, minCents: null, maxCents: null, page: 1 };
}

// The options worth a filter. Colors always are. Any other has to be shared by two or more products of one department:
// across departments the same name means different things, such as the size of a sweater and of a perfume. A value the
// address already has stays on offer, so it can be taken off.
export function offeredOptions(options: FilterChoices["options"], chosen: string[], oneDepartment: boolean): FilterChoices["options"] {
  return options
    .map(({ name, values }) => {
      const worthIt = values.some((value) => value.swatch || (oneDepartment && value.count > 1));
      return { name, values: worthIt ? values : values.filter((value) => chosen.includes(`${name}:${value.name}`)) };
    })
    .filter(({ values }) => values.length > 0);
}

// How many filters narrow the list (its categories, search and sort don't count)
export function activeFilterCount(filters: ProductFilters): number {
  const values = filters.options.length + filters.facts.length;
  return values + (filters.onSale ? 1 : 0) + (filters.inStock ? 1 : 0) + (filters.minCents !== null || filters.maxCents !== null ? 1 : 0);
}

// The price range in words, or null without one: "Up to $50", "From $20", "$20 to $50"
export function priceRange({ minCents, maxCents }: ProductFilters): string | null {
  if (minCents !== null && maxCents !== null) return `${formatMoneyBrief(minCents)} to ${formatMoneyBrief(maxCents)}`;
  if (minCents !== null) return `From ${formatMoneyBrief(minCents)}`;
  return maxCents !== null ? `Up to ${formatMoneyBrief(maxCents)}` : null;
}
