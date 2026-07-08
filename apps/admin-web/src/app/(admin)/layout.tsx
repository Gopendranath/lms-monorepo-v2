import { TooltipProvider } from "@lms/ui/components/tooltip";
import { QueryProvider } from "@/lib/query-provider";
import { AppSidebar } from "@/components/app-sidebar";

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <QueryProvider>
      <TooltipProvider>
        <AppSidebar>{children}</AppSidebar>
      </TooltipProvider>
    </QueryProvider>
  );
}
