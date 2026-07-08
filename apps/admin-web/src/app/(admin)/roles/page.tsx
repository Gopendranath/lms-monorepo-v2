import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lms/ui/components/table";
import { Card, CardContent } from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { serverFetch } from "@/lib/server-api";
import type { Role } from "@/hooks/use-roles";

interface RolesResult {
  roles: Role[];
  total: number;
}

export default async function RolesPage() {
  const data = await serverFetch<RolesResult>("/admin/roles");
  const roles = data.roles ?? [];
  const total = data.total ?? 0;

  return (
    <div>
      <PageHeader
        title="Roles"
        description={`${total} system roles. Roles are predefined and cannot be modified.`}
      />

      {roles.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No roles found.
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Users</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((role) => (
                <TableRow key={role.name}>
                  <TableCell>
                    <StatusBadge status={role.name} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {role.description}
                  </TableCell>
                  <TableCell className="text-right">{role.userCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
