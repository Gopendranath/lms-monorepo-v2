import { serverFetch } from "@/lib/server-api";
import { SettingsForm } from "./settings-form";
import type { SystemSettings } from "@/hooks/use-settings";

export default async function SettingsPage() {
  const initialData = await serverFetch<SystemSettings>(
    "/admin/system/settings",
  );

  return <SettingsForm initialData={initialData} />;
}
