import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { CategoryForm } from "@/components/admin/categories/CategoryForm";
import { DeleteCategoryButton } from "@/components/admin/categories/DeleteCategoryButton";
import { Button } from "@/components/ui/button";
import { getAdminCategory } from "@/lib/data/admin-catalog";
import { idIn } from "@/lib/paging";

type Props = { params: Promise<{ id: string }> };

async function categoryFor(props: Props) {
  const id = idIn((await props.params).id);
  return id ? getAdminCategory(id) : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await categoryFor(props))?.name ?? "Department" };
}

export default async function CategoryPage(props: Props) {
  const category = await categoryFor(props);
  if (!category) notFound();

  return (
    <>
      <AdminPageHeader
        back={{ href: "/admin/categories", label: "Departments" }}
        title={category.name}
        description={`${category.productCount} ${category.productCount === 1 ? "product" : "products"}, archived ones included`}
        actions={
          <>
            {category.productCount > 0 && (
              <Button asChild variant="outline">
                <Link href={`/admin/products?category=${category.id}&status=all`}>See its products</Link>
              </Button>
            )}
            {category.canDelete && <DeleteCategoryButton category={category} />}
          </>
        }
      />
      {/* A new version (after a save or a conflict) starts the form again from it */}
      <CategoryForm key={category.rowVersion} category={category} />
      {!category.canDelete && (
        <p className="mt-4.5 text-sm text-muted-foreground">
          Only an empty department can be deleted. Move its products to another department first, archived ones too.
        </p>
      )}
    </>
  );
}
