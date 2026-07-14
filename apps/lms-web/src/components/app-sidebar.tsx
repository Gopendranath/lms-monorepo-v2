"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bug,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@lms/ui/components/sidebar";
import { ModeToggle } from "@lms/ui/components/mode-toggle";
import { Separator } from "@lms/ui/components/separator";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import { Avatar, AvatarFallback } from "@lms/ui/components/avatar";
import { authClient } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/session";

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  roles?: Array<SessionUser["role"]>;
};

const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "My courses", url: "/my-courses", icon: Library },
  { title: "Browse courses", url: "/dashboard/courses", icon: BookOpen },
  {
    title: "Maintainer",
    url: "/dashboard/maintainer",
    icon: Bug,
    roles: ["maintainer", "superadmin", "admin"],
  },
];

function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case "superadmin":
      return "Super Admin";
    case "admin":
      return "Admin";
    case "maintainer":
      return "Maintainer";
    case "user":
      return "Student";
    default:
      return "Member";
  }
}

function userInitials(name: string | null | undefined, email: string): string {
  if (name) {
    return name
      .split(" ")
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "U";
}

interface AppSidebarProps {
  user: SessionUser;
  children: React.ReactNode;
}

export function AppSidebar({ user, children }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const items = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user.role),
  );

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCap className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold">LMS</span>
                  <span className="text-xs text-muted-foreground">
                    Learning Platform
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Learning</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={pathname === item.url}
                      render={<Link href={item.url} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarSeparator />
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="flex items-center justify-center px-2 py-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="size-4" />
                </Button>
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="my-auto h-4" />
          <Breadcrumbs pathname={pathname} />
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right text-xs sm:block">
              <p className="font-medium leading-tight">
                {user.name ?? user.email}
              </p>
              <p className="text-muted-foreground leading-tight">
                {user.email}
              </p>
            </div>
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {roleLabel(user.role)}
            </Badge>
            <Separator orientation="vertical" className="my-auto h-4" />
            <ModeToggle />
            <Separator orientation="vertical" className="my-auto h-4" />
            <Avatar className="size-8">
              <AvatarFallback className="text-xs">
                {userInitials(user.name, user.email)}
              </AvatarFallback>
            </Avatar>
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return <span className="text-sm font-medium">Dashboard</span>;
  }
  const last = segments[segments.length - 1] ?? "";
  const label = last
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return <span className="text-sm font-medium">{label}</span>;
}
