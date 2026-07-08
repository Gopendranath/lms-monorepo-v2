import { Plus } from "lucide-react";
import { Button } from "@lms/ui/components/button";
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

interface Role {
  name: string;
  userCount: number;
}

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
      <PageHeader title="Roles" description={`${total} roles configured`}>
        <Button>
          <Plus className="mr-2 size-4" />
          Add Role
        </Button>
      </PageHeader>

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
                <TableHead>Users</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((role) => (
                <TableRow key={role.name}>
                  <TableCell>
                    <StatusBadge status={role.name} />
                  </TableCell>
                  <TableCell>{role.userCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
