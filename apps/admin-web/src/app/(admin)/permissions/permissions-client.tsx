"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lms/ui/components/table";
import { Skeleton } from "@lms/ui/components/skeleton";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { useUsersWithPermissionCounts } from "@/hooks/use-user-permissions";

export function PermissionsClient() {
  const { data, isPending } = useUsersWithPermissionCounts();

  return (
    <div>
      <PageHeader
        title="User Permissions"
        description="Per-user permission control. Each user can be configured independently from the user management page."
      >
        <Badge variant="outline">Superadmin: always full</Badge>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
          <CardDescription>
            Click a user to edit their individual permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isPending && (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          )}
          {data && data.length === 0 && (
            <p className="text-sm text-muted-foreground">No users found.</p>
          )}
          {data && data.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((u) => {
                  const isSuperadmin = u.role === "superadmin";
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>
                        {isSuperadmin ? (
                          <Badge variant="default" className="gap-1">
                            <ShieldCheck className="size-3" />
                            {u.role}
                          </Badge>
                        ) : (
                          <Badge variant="outline">{u.role ?? "—"}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {isSuperadmin ? (
                          <span className="text-sm text-muted-foreground italic">
                            all (locked)
                          </span>
                        ) : (
                          <span className="text-sm">
                            {u._count.permissions} granted
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/users/${u.id}#permissions`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          Manage
                          <ExternalLink className="ml-2 size-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
