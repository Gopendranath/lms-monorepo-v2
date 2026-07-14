import { requireSession } from "@/lib/session";
import { AppSidebar } from "@/components/app-sidebar";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireSession();
  return <AppSidebar user={session.user}>{children}</AppSidebar>;
}
