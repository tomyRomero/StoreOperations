"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Hash, LifeBuoy, Search } from "lucide-react";
import { ProductStage } from "@/components/products/ProductStage";
import { useStoreBrand } from "@/components/StoreBrandProvider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/browser";
import { problemMessage } from "@/lib/api/problems";
import type { Category, Product } from "@/lib/api/types";
import { matchParts } from "@/lib/highlight";
import { formatMoneyBrief, startingPrice } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  categories: Category[];
  // From Store settings: at or below it a result says how many are left
  lowStockThreshold: number;
};

// The help pages, found by any of their words
const helpPages = [
  { href: "/shipping-returns", label: "Shipping and returns", words: ["shipping", "returns", "delivery", "refund", "exchange", "tax"] },
  { href: "/contact", label: "Contact us", words: ["contact", "help", "email", "question", "support"] },
  { href: "/account/orders", label: "Your orders", words: ["orders", "track", "tracking", "account", "receipt"] },
  { href: "/about", label: "About us", words: ["about", "story", "who"] },
  { href: "/privacy", label: "Privacy", words: ["privacy", "data", "cookies"] },
];

type Option =
  | { kind: "product"; href: string; product: Product }
  | { kind: "jump"; href: string; label: string; meta: string; icon: "category" | "help" }
  | { kind: "all"; href: string; label: string };

const mac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noChange = () => () => {};

// Whether a key press landed in a field, where "/" is just a character
function typing(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

function categoryJumps(categories: Category[]): Option[] {
  return categories.map((category) => ({ kind: "jump", href: `/products?category=${category.id}`, label: category.name, meta: "Department", icon: "category" }));
}

// Products, categories and help pages as you type. Opens with ⌘K or Ctrl+K anywhere, with /, or from
// the header. Arrow keys move, Enter opens, Escape closes.
export function SearchPalette({ categories, lowStockThreshold }: Props) {
  const { many } = useStoreBrand();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ text: string; items: Product[]; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shortcut = useSyncExternalStore(noChange, () => (mac() ? "⌘K" : "Ctrl K"), () => "⌘K");
  // On the product list, the words being searched for
  const current = pathname === "/products" ? (searchParams.get("q") ?? "") : "";

  // Asks for the first few products a moment after the last key, and keeps only the newest answer
  const search = (text: string) => {
    clearTimeout(timer.current);
    const words = text.trim();
    latest.current++;
    setProblem(null);
    if (!words) {
      setResults(null);
      return;
    }
    const request = latest.current;
    timer.current = setTimeout(async () => {
      const { data, error } = await api.GET("/api/products", { params: { query: { search: words, pageSize: 5 } } });
      if (request !== latest.current) return;
      setResults(data ? { text: words, items: data.items, total: data.totalCount } : null);
      if (!data) setProblem(problemMessage(error));
    }, 150);
  };

  const change = (text: string) => {
    setQuery(text);
    setActive(0);
    search(text);
  };

  const show = (text: string) => {
    change(text);
    setOpen(true);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const k = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (k || (event.key === "/" && !typing(event.target))) {
        event.preventDefault();
        setQuery("");
        setResults(null);
        setProblem(null);
        setActive(0);
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keeps the highlighted option in view as the arrow keys move it
  useEffect(() => {
    document.getElementById(`search-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const words = query.trim();
  const lower = words.toLowerCase();
  const products = words && results ? results.items : [];
  const waiting = words !== "" && !problem && results?.text !== words && products.length === 0;
  const nothing = words !== "" && results?.text === words && results.total === 0;
  const matched: Option[] = [
    ...categoryJumps(categories.filter((category) => !lower || category.name.toLowerCase().includes(lower))),
    ...helpPages
      .filter((page) => !lower || page.label.toLowerCase().includes(lower) || page.words.some((word) => word.startsWith(lower)))
      .map((page): Option => ({ kind: "jump", href: page.href, label: page.label, meta: "Help", icon: "help" })),
  ].slice(0, lower ? 4 : 6);
  // When nothing at all matches, the categories are still a way forward
  const jumps = nothing && matched.length === 0 ? categoryJumps(categories) : matched;
  const options: Option[] = [
    ...products.map((product): Option => ({ kind: "product", href: `/products/${product.id}`, product })),
    ...jumps,
    ...(words && results && results.total > products.length
      ? [{ kind: "all", href: `/products?q=${encodeURIComponent(words)}`, label: `See all ${results.total} results for “${words}”` } as Option]
      : []),
  ];

  const go = (option: Option | undefined) => {
    const href = option?.href ?? (words ? `/products?q=${encodeURIComponent(words)}` : null);
    if (!href) return;
    setOpen(false);
    router.push(href);
  };

  const keys = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + step + options.length) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // While the new answer is on its way, the products on show are still an older word's
      const option = options[active];
      go(option?.kind === "product" && results?.text !== words ? undefined : option);
    }
  };

  return (
    <>
      {/* The header's pill is a real search form, so it works before JavaScript loads. Once it has, pressing
          or typing in it opens the palette instead, carrying over the first key. */}
      <form role="search" action="/products" method="get" className="relative w-47 max-xl:hidden">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-[19px] -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          name="q"
          aria-label={`Search ${many}`}
          placeholder="Search"
          maxLength={100}
          onPointerDown={(event) => {
            event.preventDefault();
            show(current);
          }}
          onKeyDown={(event) => {
            if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
              event.preventDefault();
              show(event.key);
            } else if (event.key === "Enter" || event.key === "ArrowDown") {
              event.preventDefault();
              show(current);
            }
          }}
          className="h-10.5 w-full cursor-pointer rounded-full border bg-glass pl-10.5 pr-14 text-[15px] placeholder:text-muted-foreground"
        />
        <kbd aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-foreground/9 px-2 py-0.5 font-sans text-[12.5px] font-medium text-muted-foreground">
          {shortcut}
        </kbd>
      </form>
      <button
        type="button"
        aria-label="Search"
        onClick={() => show(current)}
        className="inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-foreground/9 lg:size-10.5 xl:hidden"
      >
        <Search className="size-5" aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          hideClose
          className="top-2 block max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-[680px] translate-y-0 overflow-hidden rounded-card border-foreground/12 bg-popover p-0 shadow-[0_40px_120px_var(--shadow-strong)] sm:top-[116px] sm:max-h-[calc(100dvh-140px)]"
        >
          <DialogTitle className="sr-only">Search the store</DialogTitle>
          <DialogDescription className="sr-only">Products, departments and help. Use the arrow keys to move and Enter to open.</DialogDescription>
          <div className="flex h-[66px] items-center gap-3.5 border-b border-foreground/8 px-5">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              role="combobox"
              aria-label="Search"
              aria-expanded={options.length > 0}
              aria-controls={options.length > 0 ? "search-options" : undefined}
              aria-activedescendant={options.length > 0 ? `search-option-${active}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => change(event.target.value)}
              onKeyDown={keys}
              placeholder={`Search ${many}`}
              maxLength={100}
              className="h-full min-w-0 grow bg-transparent text-[19px] font-medium outline-none placeholder:text-muted-foreground"
            />
            <kbd className="shrink-0 rounded-[7px] border border-foreground/14 px-2 py-0.5 font-sans text-xs text-muted-foreground max-sm:hidden">esc</kbd>
          </div>

          <div className="max-h-[min(60dvh,520px)] overflow-y-auto p-2.5">
            {problem && (
              <p role="alert" className="px-3 pb-2 pt-3 text-[15px] text-muted-foreground">
                {problem}
              </p>
            )}
            {nothing && (
              <p className="px-3 pb-2 pt-3 text-[15px] text-muted-foreground">
                No {many} match “{words}”{jumps.length > 0 ? ". Try a department instead:" : "."}
              </p>
            )}
            {waiting && <ProductsLoading />}
            {options.length > 0 && (
              <ul id="search-options" role="listbox" aria-label="Results" className="grid gap-0.5">
                {options.map((option, index) => {
                  const firstJump = option.kind === "jump" && (index === 0 || options[index - 1].kind !== "jump");
                  return (
                    <li key={option.href} role="presentation">
                      {index === 0 && option.kind === "product" && <GroupLabel>Products</GroupLabel>}
                      {firstJump && <GroupLabel>{words && !nothing ? "Jump to" : "Browse"}</GroupLabel>}
                      <div
                        id={`search-option-${index}`}
                        role="option"
                        aria-selected={index === active}
                        onClick={() => go(option)}
                        onMouseMove={() => index !== active && setActive(index)}
                        className={cn(
                          "flex cursor-pointer items-center gap-3.5 rounded-[14px] px-3",
                          option.kind === "product" ? "h-[60px]" : "h-12",
                          index === active && "bg-surface-3",
                        )}
                      >
                        <OptionBody option={option} words={words} lowStockThreshold={lowStockThreshold} />
                        {index === active && (
                          <kbd aria-hidden className="shrink-0 rounded-[7px] bg-foreground/10 px-1.5 py-0.5 font-sans text-xs text-ink-2 max-sm:hidden">
                            ↵
                          </kbd>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex h-[46px] items-center justify-between gap-4 border-t border-foreground/8 bg-foreground/2 px-5 text-[13px] text-muted-foreground max-sm:has-[[aria-live]:empty]:sr-only">
            <span className="flex gap-4 max-sm:hidden" aria-hidden>
              <span>↑ ↓ move</span>
              <span>↵ open</span>
              <span>esc close</span>
            </span>
            <span aria-live="polite" className="ml-auto">
              {words && results?.text === words ? (results.total === 1 ? "1 product matches" : `${results.total} products match`) : ""}
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Holds the place of the first products while they're looked up
function ProductsLoading() {
  return (
    <div aria-hidden>
      <GroupLabel>Products</GroupLabel>
      {["w-44", "w-36", "w-40"].map((width) => (
        <div key={width} className="flex h-[60px] items-center gap-3.5 px-3">
          <Skeleton className="size-11 shrink-0 rounded-xl bg-foreground/8" />
          <div className="grid gap-2">
            <Skeleton className={cn("h-3.5 bg-foreground/8", width)} />
            <Skeleton className="h-3 w-20 bg-foreground/8" />
          </div>
        </div>
      ))}
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden className="block px-3 pb-1.5 pt-2 text-[13px] text-muted-foreground">
      {children}
    </span>
  );
}

// A row's picture or icon, its words and its price or kind.
function OptionBody({ option, words, lowStockThreshold }: { option: Option; words: string; lowStockThreshold: number }) {
  if (option.kind === "product") {
    const { product } = option;
    const parts = matchParts(product.name, words);
    const regular = product.compareAtPriceCents;
    const note =
      product.stock <= 0
        ? "sold out"
        : product.onDeal
          ? `on sale${regular === null ? "" : `, was ${formatMoneyBrief(regular)}`}`
          : product.stock <= lowStockThreshold
            ? `only ${product.stock} left`
            : null;
    return (
      <>
        <ProductStage imageUrl={product.imageUrl} light={product.light} isCutOut={product.isCutOut} sizes="44px" className="size-11 shrink-0 rounded-xl bg-muted" />
        <span className="grid min-w-0 grow gap-0.5">
          <span className="truncate text-[15px] font-medium">
            {parts ? (
              <>
                {parts[0]}
                <mark className="bg-transparent font-bold text-foreground">{parts[1]}</mark>
                {parts[2]}
              </>
            ) : (
              product.name
            )}
          </span>
          <span className="truncate text-[13px] text-muted-foreground">
            {product.categoryName}
            {note && `, ${note}`}
          </span>
        </span>
        <span className="shrink-0 text-[15px] tabular-nums text-ink-2">{startingPrice(product)}</span>
      </>
    );
  }

  if (option.kind === "jump") {
    const Icon = option.icon === "category" ? Hash : LifeBuoy;
    return (
      <>
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-foreground/6"
        >
          <Icon className="size-4" />
        </span>
        <span className="grow text-[15px]">{option.label}</span>
        <span className="shrink-0 text-[13px] text-muted-foreground">{option.meta}</span>
      </>
    );
  }

  return (
    <>
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-foreground/6">
        <ArrowRight className="size-4" />
      </span>
      <span className="grow text-[15px] font-medium">{option.label}</span>
    </>
  );
}
