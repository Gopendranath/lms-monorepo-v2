import { Bug, Clock, Sparkles, Wrench } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Badge } from "@lms/ui/components/badge";
import { requireMaintainer } from "@/lib/session";

export default async function MaintainerDashboardPage() {
  const session = await requireMaintainer();
  const role = session.user.role;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-2 gap-1.5">
            <Wrench className="size-3" />
            Maintainer workspace
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight">
            Maintainer tools
          </h1>
          <p className="text-sm text-muted-foreground">
            You&apos;re signed in as a{" "}
            <span className="font-medium">{role}</span>. Use these tools to keep
            course content accurate and report issues.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="mb-2 flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Bug className="size-5" />
            </div>
            <CardTitle>Bug reports</CardTitle>
            <CardDescription>
              File and track bugs you find while reviewing course content.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Bug className="size-4" />
              <span>0 open reports</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Reporting form coming soon. You have the{" "}
              <code className="rounded bg-muted px-1">bug-report:create</code>{" "}
              permission.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-2 flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Clock className="size-5" />
            </div>
            <CardTitle>Video timestamps</CardTitle>
            <CardDescription>
              Edit chapter and section timestamps for course videos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="size-4" />
              <span>Timeline editor coming next</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              You have the{" "}
              <code className="rounded bg-muted px-1">
                video-timestamp:edit
              </code>{" "}
              permission.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What maintainers do</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Maintainers review course content for accuracy, fix typos, adjust
            video chapter timestamps, and report bugs to admins.
          </p>
          <p>
            You don&apos;t have access to user management, payments, or course
            creation. If you need elevated access, contact a super admin.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
