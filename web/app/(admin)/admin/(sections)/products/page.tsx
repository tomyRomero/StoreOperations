import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FilterTabs, ListFilters } from "@/components/admin/list/FilterTabs";
import { ListSearch } from "@/components/admin/list/ListSearch";
import { ParamSelect } from "@/components/admin/list/ParamSelect";
import { Panel } from "@/components/admin/Panel";
import { ProductsTable } from "@/components/admin/products/ProductsTable";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import type { AdminProductSort, StockLevel } from "@/lib/api/types";
import { listHref, nextSort, oneOf, withParams } from "@/lib/admin-lists";
import { adminProductsPageSize, countProducts, getAdminCategories, getAdminProducts } from "@/lib/data/admin-catalog";
import { matches } from "@/lib/format";
import { firstValue, idIn, pageNumber, searchText, type SearchParams } from "@/lib/paging";
import { storeStock } from "@/lib/stock";

export const metadata: Metadata = { title: "Products" };

const path = "/admin/products";
const stockLevels: { value: StockLevel; label: string }[] = [
  { value: "restock", label: "To restock" },
  { value: "low", label: "Running low" },
  { value: "sold_out", label: "Sold out" },
  { value: "in_stock", label: "Enough left" },
];
// By name is the default, so it has no ?sort of its own
const sorts: { value: AdminProductSort; label: string }[] = [
  { value: "sold_desc", label: "Best sellers" },
  { value: "sold", label: "Slowest sellers" },
  { value: "stock", label: "Lowest stock" },
  { value: "stock_desc", label: "Highest stock" },
  { value: "name_desc", label: "Name, Z to A" },
  { value: "price", label: "Lowest price" },
  { value: "price_desc", label: "Highest price" },
];

export default async function ProductsPage(props: { searchParams: Promise<SearchParams> }) {
  const params = await props.searchParams;
  const status = oneOf(params.status, ["archived", "all"] as const) ?? "active";
  const sort = oneOf(params.sort, sorts.map((s) => s.value));
  const filter = {
    search: searchText(params.q),
    categoryId: idIn(firstValue(params.category) ?? "") ?? undefined,
    stock: oneOf(params.stock, stockLevels.map((s) => s.value)),
    onDeal: firstValue(params.deal) === "1",
  };

  const [products, counts, store, categories] = await Promise.all([
    getAdminProducts({ ...filter, status, sort, page: pageNumber(params.page) }),
    countProducts(filter),
    countProducts(),
    getAdminCategories(),
  ]);

  const href = (changes: Record<string, string | undefined>) => listHref(path, withParams(params, changes));
  const sortHref = (column: string, firstDescending: boolean) => {
    const next = nextSort(sort ?? "name", column, firstDescending);
    return href({ sort: next === "name" ? undefined : next });
  };
  const narrowed = Boolean(filter.search || filter.categoryId || filter.stock || filter.onDeal);
  const tabs = [
    { status: "active", label: "In the store", count: counts.active },
    { status: "archived", label: "Archived", count: counts.archived },
    { status: "all", label: "All", count: counts.active + counts.archived },
  ];

  return (
    <>
      <AdminPageHeader
        title="Products"
        description={narrowed ? matches(products.totalCount, "product") : storeStock(store)}
        actions={
          <Button asChild>
            <Link href="/admin/products/new">
              <Plus aria-hidden />
              Add a product
            </Link>
          </Button>
        }
      />
      <Panel>
        <ListFilters>
          <FilterTabs
            label="Show products"
            tabs={tabs.map((tab) => ({
              label: tab.label,
              count: tab.count,
              href: href({ status: tab.status === "active" ? undefined : tab.status }),
              current: tab.status === status,
            }))}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2.5 phone:grid phone:w-full phone:grid-cols-[6fr_5fr]">
            <ParamSelect label="Department" param="category" anyLabel="All departments" options={categories.map((c) => ({ value: String(c.id), label: c.name }))} />
            <ParamSelect label="Stock" param="stock" anyLabel="Any stock" options={stockLevels} />
            <ParamSelect label="Deals" param="deal" anyLabel="Any price" options={[{ value: "1", label: "On sale" }]} />
            <ParamSelect label="Sort" param="sort" anyLabel="Name, A to Z" options={sorts} className="hidden phone:block" />
            <ListSearch label="Search products by name or department" placeholder="Name or department" className="phone:col-span-2" />
          </div>
        </ListFilters>

        {products.items.length > 0 ? (
          <ProductsTable
            products={products.items}
            categories={categories}
            sort={sort ?? "name"}
            sortHrefs={{ name: sortHref("name", false), price: sortHref("price", true), sold: sortHref("sold", true), stock: sortHref("stock", false) }}
          />
        ) : narrowed || status !== "active" ? (
          <Message
            title={narrowed ? "No products match" : "Nothing is archived"}
            action={
              <Button asChild variant="outline">
                <Link href={path}>Show the store&apos;s products</Link>
              </Button>
            }
          >
            {narrowed ? "Try another search or filter." : "A product you archive leaves the store and waits here."}
          </Message>
        ) : (
          <Message
            title="No products yet"
            action={
              <Button asChild>
                <Link href="/admin/products/new">Add the first product</Link>
              </Button>
            }
          >
            Products you add appear in the store straight away.
          </Message>
        )}
      </Panel>
      <Pagination
        pathname={path}
        searchParams={params}
        page={products.page}
        totalPages={products.totalPages}
        totalCount={products.totalCount}
        pageSize={adminProductsPageSize}
        className="mt-4"
      />
    </>
  );
}
