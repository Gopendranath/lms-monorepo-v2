import { BarChart3, BookOpen, DollarSign, Users } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import { serverFetch } from "@/lib/server-api";

interface Analytics {
  totalUsers: number;
  activeCourses: number;
  totalEnrollments: number;
  revenue: number;
  newUsersThisMonth: number;
  newCoursesThisWeek: number;
  completionRate: number;
  activeStudents: number;
}

export default async function ReportsPage() {
  const analytics = await serverFetch<Analytics>("/admin/analytics/overview");

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Platform analytics and insights"
      />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics?.totalUsers?.toLocaleString() ?? "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              +{analytics?.newUsersThisMonth ?? 0} this month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Active Courses
            </CardTitle>
            <BookOpen className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics?.activeCourses?.toLocaleString() ?? "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              +{analytics?.newCoursesThisWeek ?? 0} this week
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Enrollments</CardTitle>
            <BarChart3 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics?.totalEnrollments?.toLocaleString() ?? "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics?.completionRate ?? 0}% completion rate
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <DollarSign className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${analytics?.revenue?.toLocaleString() ?? "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics?.activeStudents ?? 0} active students
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
