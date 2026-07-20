import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type Session = {
  user: SessionUser;
  session: { id: string; expiresAt: string };
};

async function selfOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3003";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_APP_URL ?? `${proto}://${host}`;
}

export const getSession = cache(async (): Promise<Session | null> => {
  const h = await headers();
  const cookie = h.get("cookie") ?? "";
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? (await selfOrigin());

  try {
    const res = await fetch(`${apiUrl}/api/auth/get-session`, {
      headers: { cookie, "X-App": "admin" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Session | null;
    if (!data?.user) return null;
    return data;
  } catch {
    return null;
  }
});

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    const h = await headers();
    const from = h.get("x-pathname") ?? "/";
    redirect(`/login?from=${encodeURIComponent(from)}`);
  }
  return session;
}

const ADMIN_ROLES = new Set(["superadmin", "admin"]);

export async function requireAdmin(): Promise<Session> {
  const session = await requireSession();
  if (!ADMIN_ROLES.has(session.user.role)) {
    redirect("/login?error=forbidden");
  }
  return session;
}

export async function requireSuperadmin(): Promise<Session> {
  const session = await requireSession();
  if (session.user.role !== "superadmin") {
    redirect("/");
  }
  return session;
}
