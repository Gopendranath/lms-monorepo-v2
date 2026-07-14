"use client";

import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";
import { ModeToggle } from "@lms/ui/components/mode-toggle";
import { Button } from "@lms/ui/components/button";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

export function MarketingShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { data: sessionData } = authClient.useSession();
  const user = sessionData?.user;
  const router = useRouter();

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </div>
            <span>LMS</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Button variant="ghost" size="sm" render={<Link href="/courses" />}>
              <BookOpen className="mr-1.5 size-4" />
              Browse courses
            </Button>
          </nav>
          <div className="flex items-center gap-2">
            <ModeToggle />
            {user ? (
              <>
                <Button size="sm" render={<Link href="/dashboard" />}>
                  Dashboard
                </Button>
                <Button variant="ghost" size="sm" onClick={handleSignOut}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  render={<Link href="/login" />}
                >
                  Sign in
                </Button>
                <Button size="sm" render={<Link href="/register" />}>
                  Get started
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} LMS. All rights reserved.</p>
          <p>Learning Management System</p>
        </div>
      </footer>
    </div>
  );
}
