"use client";

import {
  BarChart3,
  BookOpen,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { UploadNavIndicator } from "@/components/upload-nav-indicator";
import { Badge } from "@lms/ui/components/badge";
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
  SidebarTrigger,
} from "@lms/ui/components/sidebar";
import { ModeToggle } from "@lms/ui/components/mode-toggle";
import { Separator } from "@lms/ui/components/separator";
import { Avatar, AvatarFallback } from "@lms/ui/components/avatar";

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  requiresSuperadmin?: boolean;
};

const items: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Users", url: "/users", icon: Users },
  { title: "Courses", url: "/courses", icon: BookOpen },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Roles", url: "/roles", icon: Shield },
  { title: "Settings", url: "/settings", icon: Settings },
  {
    title: "Permissions",
    url: "/permissions",
    icon: KeyRound,
    requiresSuperadmin: true,
  },
];

type AppSidebarProps = {
  children: React.ReactNode;
  userRole: string;
};

export function AppSidebar({ children, userRole }: AppSidebarProps) {
  const router = useRouter();
  const isSuperadmin = userRole === "superadmin";
  const isAdmin = userRole === "admin";

  async function handleLogout() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Shield className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold">Admin</span>
                  <span className="text-xs text-muted-foreground">
                    Management Panel
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navigation</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => {
                  if (item.requiresSuperadmin && !isSuperadmin) {
                    if (!isAdmin) return null;
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          aria-disabled
                          tooltip="Requires superadmin permission"
                        >
                          <item.icon />
                          <span>{item.title}</span>
                          <Badge
                            variant="outline"
                            className="ml-auto text-[10px] font-normal"
                          >
                            Superadmin only
                          </Badge>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        render={
                          <Link href={item.url}>
                            <item.icon />
                            <span>{item.title}</span>
                          </Link>
                        }
                      />
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="flex items-center justify-center px-2 py-1">
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center text-muted-foreground hover:text-foreground"
                  title="Logout"
                >
                  <LogOut className="size-4" />
                </button>
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4 my-auto mr-2" />
          <span className="text-sm font-medium">Admin Panel</span>
          <div className="ml-auto flex items-center gap-2">
            <UploadNavIndicator />
            <ModeToggle />
            <Separator orientation="vertical" className="h-4 my-auto mr-2" />
            <Avatar className="size-8">
              <AvatarFallback className="text-xs text-muted-foreground">
                A
              </AvatarFallback>
            </Avatar>
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
