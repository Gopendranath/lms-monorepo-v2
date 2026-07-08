import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { PermissionsClient } from "./permissions-client";
import type { UserRole } from "@/hooks/use-users";

interface SessionUser {
  id: string;
  role?: string | null;
}

export default async function PermissionsPage() {
  // Gate at the server: only superadmin can manage permissions.
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  const res = await fetch(`${baseUrl}/api/auth/get-session`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (!res.ok) {
    redirect("/login");
  }
  const body = (await res.json()) as { user?: SessionUser } | null;
  const role = body?.user?.role as UserRole | undefined;
  if (role !== "superadmin") {
    redirect("/");
  }

  return <PermissionsClient />;
}
