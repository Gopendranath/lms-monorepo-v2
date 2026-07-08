"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, MoreHorizontal, Plus, Search } from "lucide-react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { cn } from "@lms/ui/lib/utils";
import { Button, buttonVariants } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lms/ui/components/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lms/ui/components/dropdown-menu";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { UserForm } from "@/components/user-form";
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useSetUserRole,
  useToggleUserBan,
  usePrefetchUsers,
  type UserFilters,
  type PaginatedResult,
  type User,
  type UserRole,
  type UserRoleFilter,
  type CreateUserInput,
} from "@/hooks/use-users";
import {
  useCanCreateUser,
  useCanDeleteUser,
  useCanBanUser,
  useCanEditUser,
  useCanChangeRole,
} from "@/hooks/use-current-user";

const roleOptions: { value: UserRoleFilter; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "superadmin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "maintainer", label: "Maintainer" },
  { value: "user", label: "User" },
];

const setRoleOptions: { value: UserRole; label: string }[] = [
  { value: "superadmin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "maintainer", label: "Maintainer" },
  { value: "user", label: "User" },
];

interface UsersClientProps {
  initialFilters: UserFilters;
  initialData: PaginatedResult<User>;
}

export function UsersClient({ initialFilters, initialData }: UsersClientProps) {
  const router = useRouter();
  const canCreate = useCanCreateUser();
  const canDelete = useCanDeleteUser();
  const canBan = useCanBanUser();
  const canEdit = useCanEditUser();
  const canChangeRole = useCanChangeRole();
  const [page, setPage] = useState(initialFilters.page);
  const [search, setSearch] = useState(initialFilters.search ?? "");
  const [roleFilter, setRoleFilter] = useState(initialFilters.role ?? "all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const limit = initialFilters.limit;

  const filters = useMemo(
    () => ({ page, limit, role: roleFilter, search }),
    [page, roleFilter, search, limit],
  );

  const isInitialQuery = useMemo(
    () => JSON.stringify(filters) === JSON.stringify(initialFilters),
    [filters, initialFilters],
  );

  const { data, isLoading, isFetching } = useUsers(
    filters,
    isInitialQuery ? initialData : undefined,
  );
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();
  const setUserRole = useSetUserRole();
  const toggleBan = useToggleUserBan();

  const users = data?.users ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  usePrefetchUsers(filters, totalPages);

  function handleSearch() {
    setPage(1);
  }

  function openCreate() {
    setEditingUser(null);
    setFormOpen(true);
  }

  function openEdit(user: User) {
    setEditingUser(user);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingUser(null);
  }

  async function handleSubmit(data: CreateUserInput) {
    if (editingUser) {
      await updateUser.mutateAsync({ userId: editingUser.id, data });
    } else {
      await createUser.mutateAsync(data);
    }
    closeForm();
  }

  async function handleDelete() {
    if (!deleteId) return;
    await deleteUser.mutateAsync(deleteId);
    setDeleteId(null);
  }

  function handleRoleChange(userId: string, role: UserRole) {
    setUserRole.mutate({ userId, role });
  }

  function handleBanToggle(user: User) {
    toggleBan.mutate({
      userId: user.id,
      banned: !user.banned,
      banReason: user.banned ? undefined : "Violation of platform policies",
    });
  }

  return (
    <div>
      <PageHeader title="Users" description={`${total} total users`}>
        {canCreate && (
          <Button onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add User
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
        </div>
        <Select
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter((v as UserRoleFilter) ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            {roleOptions.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="relative rounded-lg border">
        {isFetching && !isLoading && (
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-2 rounded-t-lg border-b bg-background/80 py-1 backdrop-blur-sm">
            <Loader2 className="size-3 animate-spin text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Refreshing...</span>
          </div>
        )}
        <Table
          className={cn(
            isFetching && !isLoading && "opacity-60 transition-opacity",
          )}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-48" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-8" />
                  </TableCell>
                </TableRow>
              ))
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground"
                >
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/users/${user.id}`}
                      className="hover:underline focus:underline outline-none"
                    >
                      {user.name}
                    </Link>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <StatusBadge status={user.role ?? "user"} />
                  </TableCell>
                  <TableCell>
                    {user.banned ? <StatusBadge status="banned" /> : "Active"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className={buttonVariants({
                          variant: "ghost",
                          size: "icon-sm",
                        })}
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => router.push(`/users/${user.id}`)}
                        >
                          View Details
                        </DropdownMenuItem>
                        {canEdit && (
                          <DropdownMenuItem onClick={() => openEdit(user)}>
                            Edit
                          </DropdownMenuItem>
                        )}
                        {canChangeRole && (
                          <>
                            <DropdownMenuSeparator />
                            {setRoleOptions.map((r) => (
                              <DropdownMenuItem
                                key={r.value}
                                onClick={() =>
                                  handleRoleChange(user.id, r.value)
                                }
                                disabled={user.role === r.value}
                              >
                                Set {r.label}
                              </DropdownMenuItem>
                            ))}
                          </>
                        )}
                        {canBan && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleBanToggle(user)}
                            >
                              {user.banned ? "Unban" : "Ban"}
                            </DropdownMenuItem>
                          </>
                        )}
                        {canDelete && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteId(user.id)}
                            >
                              Delete
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <UserForm
        user={editingUser}
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) closeForm();
          else setFormOpen(open);
        }}
        onSubmit={handleSubmit}
        isPending={createUser.isPending || updateUser.isPending}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete User"
        description="Are you sure you want to delete this user? This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
