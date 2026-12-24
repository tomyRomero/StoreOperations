import { useRouter } from "next/navigation";
import { productFiltersHref, type ProductFilters } from "@/lib/product-filters";

// Goes to the list these filters make, without moving the page unless the list's first products are above it
export function useShowFilters() {
  const router = useRouter();
  return (filters: ProductFilters) => {
    const list = document.getElementById("products");
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView();
    router.push(productFiltersHref(filters), { scroll: false });
  };
}
