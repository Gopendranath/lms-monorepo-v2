"use client";

import { useState } from "react";
import { Mail, Shield } from "lucide-react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Badge } from "@lms/ui/components/badge";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { UserForm } from "@/components/user-form";
import {
  useUser,
  useUpdateUser,
  useToggleUserBan,
  useDeleteUser,
  useSetUserRole,
  type User,
  type UserRole,
  type CreateUserInput,
} from "@/hooks/use-users";
import { roleDescriptions } from "@/lib/permissions";
import { UserPermissionsEditor } from "@/components/user-permissions-editor";
import { useRouter } from "next/navigation";
import {
  useCanChangeRole,
  useCanDeleteUser,
  useCanBanUser,
  useCanEditUser,
  useCanManagePermissions,
} from "@/hooks/use-current-user";

interface UserDetailClientProps {
  initialUser: User;
}

export function UserDetailClient({ initialUser }: UserDetailClientProps) {
  const router = useRouter();
  const canChangeRole = useCanChangeRole();
  const canDelete = useCanDeleteUser();
  const canBan = useCanBanUser();
  const canEdit = useCanEditUser();
  const canManagePermissions = useCanManagePermissions();
  const { data: user, isLoading } = useUser(initialUser.id, initialUser);
  const updateUser = useUpdateUser();
  const toggleBan = useToggleUserBan();
  const deleteUser = useDeleteUser();
  const setUserRole = useSetUserRole();

  const [formOpen, setFormOpen] = useState(false);

  async function handleSubmit(data: CreateUserInput) {
    if (!user) return;
    await updateUser.mutateAsync({ userId: user.id, data });
    setFormOpen(false);
  }

  async function handleDelete() {
    if (!user) return;
    await deleteUser.mutateAsync(user.id);
    router.push("/users");
  }

  function handleBanToggle() {
    if (!user) return;
    toggleBan.mutate({
      userId: user.id,
      banned: !user.banned,
      banReason: user.banned ? undefined : "Violation of platform policies",
    });
  }

  function handleRoleChange(role: UserRole) {
    if (!user) return;
    setUserRole.mutate({ userId: user.id, role });
  }

  if (isLoading || !user) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const role = user.role;

  return (
    <div>
      <PageHeader title={user.name} description={user.email}>
        {canEdit && (
          <Button variant="outline" onClick={() => setFormOpen(true)}>
            Edit
          </Button>
        )}
        {canBan && (
          <Button
            variant="outline"
            onClick={handleBanToggle}
            disabled={toggleBan.isPending}
          >
            {user.banned ? "Unban" : "Ban"}
          </Button>
        )}
        {canDelete && (
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteUser.isPending}
          >
            Delete
          </Button>
        )}
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-4" />
              Account
            </CardTitle>
            <CardDescription>Account information and status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Email</span>
              <span className="text-sm font-medium">{user.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Role</span>
              <StatusBadge status={role ?? "user"} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Status</span>
              {user.banned ? (
                <StatusBadge status="banned" />
              ) : (
                <Badge variant="secondary">Active</Badge>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Email Verified
              </span>
              <Badge variant={user.emailVerified ? "default" : "outline"}>
                {user.emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Joined</span>
              <span className="text-sm font-medium">
                {new Date(user.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Updated</span>
              <span className="text-sm font-medium">
                {new Date(user.updatedAt).toLocaleString()}
              </span>
            </div>
            {user.banned && user.banReason && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-3">
                <p className="text-sm font-medium text-destructive">
                  Ban Reason
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {user.banReason}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="size-4" />
              Role
            </CardTitle>
            <CardDescription>Assign a role to this user</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {roleDescriptions[role ?? "user"]}
            </p>
            {canChangeRole ? (
              <div className="flex flex-wrap gap-2">
                {(
                  ["superadmin", "admin", "maintainer", "user"] as UserRole[]
                ).map((r) => (
                  <Button
                    key={r}
                    variant={role === r ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleRoleChange(r)}
                    disabled={setUserRole.isPending || role === r}
                  >
                    {r}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic">
                Only superadmins can change roles.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4">
        <UserPermissionsEditor
          userId={user.id}
          canManage={canManagePermissions}
          isTargetSuperadmin={role === "superadmin"}
          targetRole={role as UserRole}
        />
      </div>

      <UserForm
        user={user}
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleSubmit}
        isPending={updateUser.isPending}
      />
    </div>
  );
}
