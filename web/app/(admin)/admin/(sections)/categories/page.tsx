import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ListFilters } from "@/components/admin/list/FilterTabs";
import { ListSearch } from "@/components/admin/list/ListSearch";
import { Panel } from "@/components/admin/Panel";
import { Thumb } from "@/components/admin/Thumb";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { getAdminCategories } from "@/lib/data/admin-catalog";
import { matches, plural } from "@/lib/format";
import { firstValue, type SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Departments" };

// A store has a handful of categories, so they all load at once and the search narrows them here
export default async function CategoriesPage(props: { searchParams: Promise<SearchParams> }) {
  const search = (firstValue((await props.searchParams).q) ?? "").trim().toLowerCase();
  const categories = await getAdminCategories();
  const shown = categories.filter((c) => c.name.toLowerCase().includes(search));

  return (
    <>
      <AdminPageHeader
        title="Departments"
        description={search ? matches(shown.length, "department") : `${plural(categories.length, "department")} to shop by`}
        actions={
          <Button asChild>
            <Link href="/admin/categories/new">
              <Plus aria-hidden />
              Add a department
            </Link>
          </Button>
        }
      />
      <Panel>
        {categories.length > 0 && (
          <ListFilters>
            <ListSearch label="Search departments" placeholder="Department" />
          </ListFilters>
        )}
        {shown.length > 0 ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-px bg-border phone:grid-cols-1">
            {shown.map((category) => (
              <li key={category.id} className="bg-card">
                <Link href={`/admin/categories/${category.id}`} className="flex h-full items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted/60 phone:px-4">
                  <Thumb photo={{ imageUrl: category.imageUrl, isCutOut: false }} size={64} className="rounded-xl" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block font-medium">{category.name}</span>
                    <span className="block text-sm text-muted-foreground">{plural(category.productCount, "product")}</span>
                  </span>
                  <ChevronRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : search ? (
          <Message
            title="No departments match"
            action={
              <Button asChild variant="outline">
                <Link href="/admin/categories">Show all departments</Link>
              </Button>
            }
          >
            Try another name.
          </Message>
        ) : (
          <Message
            title="No departments yet"
            action={
              <Button asChild>
                <Link href="/admin/categories/new">Add the first department</Link>
              </Button>
            }
          >
            Every product belongs to a department, so start here.
          </Message>
        )}
      </Panel>
    </>
  );
}
