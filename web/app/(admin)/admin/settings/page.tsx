import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StoreSettingsForm } from "@/components/admin/settings/StoreSettingsForm";
import { getAdminSettings } from "@/lib/data/admin-store";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const settings = await getAdminSettings();

  return (
    <>
      <AdminPageHeader title="Settings" />
      {/* A new version (after a save or a conflict) starts the form again from it */}
      <StoreSettingsForm key={settings.rowVersion} settings={settings} />
    </>
  );
}
