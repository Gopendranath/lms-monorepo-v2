import { requireSuperadmin } from "@/lib/session";
import { PermissionsClient } from "./permissions-client";

export default async function PermissionsPage() {
  await requireSuperadmin();
  return <PermissionsClient />;
}
