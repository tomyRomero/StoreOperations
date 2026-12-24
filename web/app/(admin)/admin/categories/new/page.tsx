import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { CategoryForm } from "@/components/admin/categories/CategoryForm";

export const metadata: Metadata = { title: "Add a department" };

export default function NewCategoryPage() {
  return (
    <>
      <AdminPageHeader back={{ href: "/admin/categories", label: "Departments" }} title="Add a department" description="It shows in the store's menu and on its home page." />
      <CategoryForm category={null} />
    </>
  );
}
