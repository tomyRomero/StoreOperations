import Image from "next/image";
import Link from "next/link";
import type { Category, Product, StoreSettings } from "@/lib/api/types";
import { formatMoneyBrief, savingOf } from "@/lib/money";
import { countOf } from "@/lib/storefront";
import { cn } from "@/lib/utils";
import { SectionHead } from "./SectionHead";

type Props = {
  categories: Category[];
  // The store's products. A tile with one of them in its picture has that one's light. Any other picture is taken for
  // a photograph.
  products: Product[];
  // The biggest saving first
  deals: Product[];
  settings: StoreSettings;
};

// A tile's place in a grid of four columns, or two on a phone
const shapes = {
  one: "",
  wide: "col-span-2",
  tall: "row-span-2",
  big: "col-span-2 max-lg:min-h-75 lg:row-span-2",
  full: "col-span-2 lg:col-span-4",
};
type Shape = keyof typeof shapes;

// For two to seven departments, shapes that leave no hole in the grid. Beside them the deal tile takes two
// columns, or a whole row after four.
const layouts: { plain: Shape[]; withDeal: Shape[] }[] = [
  { plain: ["wide", "wide"], withDeal: ["big", "wide"] },
  { plain: ["big", "wide", "wide"], withDeal: ["big", "one", "one"] },
  { plain: ["big", "one", "tall", "one"], withDeal: ["big", "one", "tall", "one"] },
  { plain: ["big", "one", "one", "one", "one"], withDeal: ["big", "one", "tall", "one", "wide"] },
  { plain: ["big", "one", "tall", "one", "wide", "wide"], withDeal: ["big", "one", "tall", "one", "one", "one"] },
  { plain: ["big", "one", "one", "one", "one", "wide", "wide"], withDeal: ["big", "one", "one", "one", "one", "one", "one"] },
];

const tile =
  "group relative isolate flex min-w-0 flex-col items-start overflow-hidden rounded-card border bg-card px-4 py-3.5 lg:px-6 lg:py-5.5";

// The departments with something in them, the fullest first, and what's on sale. More than seven are a click away in
// the shop, and one is all there is, so it needs no choosing.
export function DepartmentTiles({ categories, products, deals, settings }: Props) {
  const filled = categories.filter((category) => category.productCount > 0).sort((a, b) => b.productCount - a.productCount);
  const shown = filled.slice(0, 7);
  if (shown.length < 2) return null;

  const layout = layouts[shown.length - 2][deals.length > 0 ? "withDeal" : "plain"];

  return (
    <section aria-labelledby="departments-heading" className="container pt-15 lg:pt-24">
      <SectionHead id="departments-heading" title="Shop by department" href={filled.length > shown.length ? "/products" : undefined} />
      <ul className="grid auto-rows-[minmax(200px,auto)] grid-flow-dense grid-cols-2 gap-2.5 lg:auto-rows-[264px] lg:grid-cols-4 lg:gap-4.5 xl:auto-rows-[300px]">
        {shown.map((category, i) => {
          const shape = layout[i];
          const big = shape === "big";
          const pictured = products.find((p) => p.imageUrl === category.imageUrl);
          return (
            <li key={category.id} className={cn("flex", shapes[shape])}>
              <Link href={`/products?category=${category.id}`} className={cn(tile, "flex-1", big && "lg:px-9 lg:py-8")}>
                <TileLight light={pictured?.light} className={big ? "[--y:56%]" : shape === "wide" ? "[--x:73%] [--y:58%]" : "[--y:66%]"} />
                <h3 className={cn("font-semibold tracking-[-0.03em] [overflow-wrap:anywhere]", big ? "text-[30px]/[1.15] lg:text-[46px]/[1.15] lg:tracking-[-0.045em]" : "text-[19px]/[1.15] lg:text-2xl/[1.15]")}>
                  {category.name}
                </h3>
                <p className={cn("mt-0.5 text-muted-foreground lg:mt-1", big ? "text-[15px]/snug lg:mt-2 lg:text-[17px]/snug" : "text-[14.5px]/snug lg:text-[15px]/snug")}>
                  <span className={cn(!big && "max-xl:hidden")}>{countOf(category.productCount, settings)}</span>
                  {category.fromPriceCents !== null && (
                    <>
                      <span className={cn(!big && "max-xl:hidden")}>, from </span>
                      {!big && <span className="xl:hidden">From </span>}
                      {formatMoneyBrief(category.fromPriceCents)}
                    </>
                  )}
                </p>
                <TilePicture
                  imageUrl={category.imageUrl}
                  isCutOut={pictured?.isCutOut ?? false}
                  beside={shape === "wide"}
                  sizes={shape === "one" || shape === "tall" ? "(min-width: 1024px) 320px, 45vw" : "(min-width: 1024px) 600px, 90vw"}
                />
              </Link>
            </li>
          );
        })}
        {deals.length > 0 && <DealTile deals={deals} shape={shown.length === 4 ? "full" : "wide"} />}
      </ul>
    </section>
  );
}

function DealTile({ deals, shape }: { deals: Product[]; shape: Shape }) {
  const [best] = deals;
  const saving = savingOf(best);
  const names = deals.slice(0, 3).map((deal) => deal.name);

  return (
    <li className={cn("flex", shapes[shape])}>
      <Link href="/products?sale=1" className={cn(tile, "min-h-56 flex-1 max-lg:p-5")}>
        <TileLight light={best.light} className="[--x:73%] [--y:58%]" />
        <h3 className="max-w-[60%] text-[28px] font-semibold leading-[1.1] tracking-[-0.045em] lg:max-w-[44%] lg:text-[38px]">{saving > 0 ? `Up to ${saving}% off` : "On sale"}</h3>
        <p className="mt-2 line-clamp-4 max-w-[42%] text-[14.5px]/snug text-muted-foreground lg:max-w-[36%] lg:text-[15px]/snug">{new Intl.ListFormat("en-US").format(deals.length > 3 ? [...names.slice(0, 2), "more"] : names)}</p>
        <span className="mt-auto inline-flex h-11.5 items-center rounded-button bg-primary px-5 text-[15px] font-medium text-primary-foreground">See the sale</span>
        <TilePicture imageUrl={best.imageUrl} isCutOut={best.isCutOut} beside sizes="(min-width: 1024px) 450px, 70vw" />
      </Link>
    </li>
  );
}

function TileLight({ light, className }: { light?: string | null; className: string }) {
  if (!light) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "absolute inset-0 -z-20 bg-[radial-gradient(62%_56%_at_var(--x,50%)_var(--y),color-mix(in_oklab,var(--light)_calc(var(--light-strength)*100%),transparent),transparent)] opacity-80 transition-opacity duration-300 group-hover:opacity-100",
        className,
      )}
      style={{ "--light": light } as React.CSSProperties}
    />
  );
}

type PictureProps = {
  imageUrl: string;
  isCutOut: boolean;
  // Beside the words instead of under them
  beside: boolean;
  sizes: string;
};

// A photograph fills what the words leave of the tile, up to its edges. A cut-out is shown whole, and goes over the
// tile's padding but not past its edge, so its shadow isn't cut off.
function TilePicture({ imageUrl, isCutOut, beside, sizes }: PictureProps) {
  const place = beside
    ? ["absolute", isCutOut ? "-right-[5%] bottom-0 top-6 w-[68%] lg:top-0" : "inset-y-0 right-0 w-1/2"]
    : ["relative flex-1 self-stretch", isCutOut ? "-mx-4 -mb-3.5 mt-4 lg:-mx-6 lg:-mb-5.5" : "-mx-9 -mb-8 mt-3 lg:mt-4"];
  return (
    <span className={cn("-z-10 transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-[1.03]", place)}>
      <Image src={imageUrl} alt="" fill sizes={sizes} className={isCutOut ? "object-contain object-bottom" : "object-cover"} />
    </span>
  );
}
