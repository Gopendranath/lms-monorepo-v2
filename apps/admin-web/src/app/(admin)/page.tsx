import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import Link from "next/link";
import { Badge } from "@lms/ui/components/badge";
import { buttonVariants } from "@lms/ui/components/button";
import { BarChart3, BookOpen, DollarSign, Shield, Users } from "lucide-react";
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

export default async function Home() {
  const analytics = await serverFetch<Analytics>("/admin/analytics/overview");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics.totalUsers.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              +{analytics.newUsersThisMonth} this month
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
              {analytics.activeCourses.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              +{analytics.newCoursesThisWeek} this week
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
              {analytics.totalEnrollments.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics.completionRate}% completion rate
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
              ${analytics.revenue.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics.activeStudents} active students
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Users</CardTitle>
            <CardDescription>
              Latest user registrations on the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { name: "John Doe", email: "john@example.com", role: "Admin" },
                {
                  name: "Jane Smith",
                  email: "jane@example.com",
                  role: "Instructor",
                },
                {
                  name: "Bob Johnson",
                  email: "bob@example.com",
                  role: "Student",
                },
                {
                  name: "Alice Brown",
                  email: "alice@example.com",
                  role: "Instructor",
                },
                {
                  name: "Charlie Wilson",
                  email: "charlie@example.com",
                  role: "Student",
                },
              ].map((user) => (
                <div
                  key={user.email}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{user.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                  <Badge variant="secondary">{user.role}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common administrative tasks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              href="/users"
              className={buttonVariants({
                variant: "outline",
                className: "w-full justify-start",
              })}
            >
              <Users className="mr-2 size-4" />
              Manage Users
            </Link>
            <Link
              href="/courses"
              className={buttonVariants({
                variant: "outline",
                className: "w-full justify-start",
              })}
            >
              <BookOpen className="mr-2 size-4" />
              Review Courses
            </Link>
            <Link
              href="/roles"
              className={buttonVariants({
                variant: "outline",
                className: "w-full justify-start",
              })}
            >
              <Shield className="mr-2 size-4" />
              Edit Role Permissions
            </Link>
            <Link
              href="/reports"
              className={buttonVariants({
                variant: "outline",
                className: "w-full justify-start",
              })}
            >
              <BarChart3 className="mr-2 size-4" />
              Generate Report
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
