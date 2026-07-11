"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Loader2, Search, ShieldCheck, X } from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Input } from "@lms/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import { Skeleton } from "@lms/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lms/ui/components/table";
import {
  permissionResources,
  PERMISSION_STATEMENTS,
  type PermissionAction,
  type PermissionResource,
  type UserRole,
} from "@lms/types";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import {
  useUsersWithPermissionCounts,
  type UsersWithPermissionCountsFilters,
} from "@/hooks/use-user-permissions";

const roleFilterOptions: { value: UserRole | "all"; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "superadmin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "maintainer", label: "Maintainer" },
  { value: "user", label: "User" },
];

type ScopeValue = PermissionResource | "all";
type ActionValue = string | "all";

const ALL_SCOPES = "all" as const;
const ALL_ROLES = "all" as const;
const ANY_ACTION = "all" as const;

export function PermissionsClient() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [scopeFilter, setScopeFilter] = useState<ScopeValue>("all");
  const [actionFilter, setActionFilter] = useState<ActionValue>("all");

  const scopeActions = useMemo<readonly string[]>(
    () =>
      scopeFilter === ALL_SCOPES ? [] : PERMISSION_STATEMENTS[scopeFilter],
    [scopeFilter],
  );

  const serverFilters = useMemo<UsersWithPermissionCountsFilters>(
    () => ({
      role: roleFilter === ALL_ROLES ? undefined : roleFilter,
      scope: scopeFilter === ALL_SCOPES ? undefined : scopeFilter,
      action:
        scopeFilter === ALL_SCOPES || actionFilter === ANY_ACTION
          ? undefined
          : (actionFilter as PermissionAction),
    }),
    [roleFilter, scopeFilter, actionFilter],
  );

  const { data, isPending, isFetching } =
    useUsersWithPermissionCounts(serverFilters);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [data, search]);

  const activeFilterCount =
    (roleFilter !== ALL_ROLES ? 1 : 0) +
    (scopeFilter !== ALL_SCOPES ? 1 : 0) +
    (actionFilter !== ANY_ACTION ? 1 : 0) +
    (search.trim() ? 1 : 0);

  function clearFilters() {
    setSearch("");
    setRoleFilter("all");
    setScopeFilter("all");
    setActionFilter("all");
  }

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
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                className="pl-10"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={roleFilter}
              onValueChange={(v) => setRoleFilter(v as UserRole | "all")}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All roles" />
              </SelectTrigger>
              <SelectContent>
                {roleFilterOptions.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={scopeFilter}
              onValueChange={(v) => setScopeFilter(v as ScopeValue)}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All scopes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SCOPES}>All scopes</SelectItem>
                {permissionResources.map((s) => (
                  <SelectItem key={s} value={s}>
                    <span className="font-mono text-xs">{s}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={actionFilter}
              onValueChange={(v) => setActionFilter(v ?? ANY_ACTION)}
              disabled={scopeFilter === ALL_SCOPES}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Any action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY_ACTION}>Any action</SelectItem>
                {scopeActions.map((a) => (
                  <SelectItem key={a} value={a}>
                    <span className="font-mono text-xs">{a}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="mr-1 size-3" />
                Clear ({activeFilterCount})
              </Button>
            )}
          </div>

          {isPending ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {data && data.length > 0
                ? "No users match the current search."
                : "No users found."}
            </p>
          ) : (
            <div className="relative">
              {isFetching && (
                <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-2 rounded-t-md border-b bg-background/80 py-1 backdrop-blur-sm">
                  <Loader2 className="size-3 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    Refreshing...
                  </span>
                </div>
              )}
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
                  {filtered.map((u) => {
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
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
