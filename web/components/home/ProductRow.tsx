import { ProductCard } from "@/components/products/ProductCard";
import type { Product } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { SectionHead } from "./SectionHead";

type Props = {
  id: string;
  title: string;
  // Where all of them are
  href: string;
  // The first four are shown
  products: Product[];
  lowStockThreshold: number;
};

// Fewer than four are wider, at the height of four, so a small store's row is as full as a large one's
const two = "md:grid-cols-2 md:[--card-aspect:2/1.02]";
const columns = [two, two, "md:grid-cols-3 md:[--card-aspect:4/3.06]", "md:grid-cols-4"];

// A titled row of products. Nothing to show, no section.
export function ProductRow({ id, title, href, products, lowStockThreshold }: Props) {
  const shown = products.slice(0, 4);
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby={`${id}-heading`} className="container pt-15 lg:pt-24">
      <SectionHead id={`${id}-heading`} title={title} href={href} />
      <ul className={cn("grid grid-cols-2 gap-2.5 lg:gap-4.5", columns[shown.length - 1])}>
        {shown.map((product, i) => {
          const alone = i === shown.length - 1 && i % 2 === 0;
          return (
            <li key={product.id} className={cn(alone && "max-md:col-span-2 max-md:[--card-aspect:2/1.02]")}>
              <ProductCard product={product} lowStockThreshold={lowStockThreshold} wide={alone || shown.length < 3} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
