import { TooltipProvider } from "@lms/ui/components/tooltip";
import { QueryProvider } from "@/lib/query-provider";
import { AppSidebar } from "@/components/app-sidebar";
import { requireAdmin } from "@/lib/session";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdmin();
  const userRole = session.user.role;

  return (
    <QueryProvider>
      <TooltipProvider>
        <AppSidebar userRole={userRole}>{children}</AppSidebar>
      </TooltipProvider>
    </QueryProvider>
  );
}
