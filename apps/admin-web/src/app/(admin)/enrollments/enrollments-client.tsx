"use client";

import { useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { cn } from "@lms/ui/lib/utils";
import { Button } from "@lms/ui/components/button";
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
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  useEnrollments,
  useUpdateEnrollmentStatus,
  useDeleteEnrollment,
  usePrefetchEnrollments,
  type EnrollmentFilters,
  type PaginatedResult,
  type Enrollment,
} from "@/hooks/use-enrollments";

interface EnrollmentsClientProps {
  initialFilters: EnrollmentFilters;
  initialData: PaginatedResult<Enrollment>;
}

export function EnrollmentsClient({
  initialFilters,
  initialData,
}: EnrollmentsClientProps) {
  const [page, setPage] = useState(initialFilters.page);
  const [statusFilter, setStatusFilter] = useState(
    initialFilters.status ?? "all",
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const limit = initialFilters.limit;

  const filters = useMemo(
    () => ({ page, limit, status: statusFilter }),
    [page, statusFilter, limit],
  );

  const isInitialQuery = useMemo(
    () => JSON.stringify(filters) === JSON.stringify(initialFilters),
    [filters, initialFilters],
  );

  const { data, isLoading, isFetching } = useEnrollments(
    filters,
    isInitialQuery ? initialData : undefined,
  );
  const updateStatus = useUpdateEnrollmentStatus();
  const deleteEnrollment = useDeleteEnrollment();

  const enrollments = data?.enrollments ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  usePrefetchEnrollments(filters, totalPages);

  async function handleDelete() {
    if (!deleteId) return;
    await deleteEnrollment.mutateAsync(deleteId);
    setDeleteId(null);
  }

  return (
    <div>
      <PageHeader
        title="Enrollments"
        description={`${total} total enrollments`}
      />

      <div className="mb-4 flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search enrollments..." className="pl-10" />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v ?? "");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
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
              <TableHead>User</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Enrolled</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="mb-1 h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-40" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-12" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                </TableRow>
              ))
            ) : enrollments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground"
                >
                  No enrollments found.
                </TableCell>
              </TableRow>
            ) : (
              enrollments.map((enr) => (
                <TableRow key={enr.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{enr.user.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {enr.user.email}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{enr.course.title}</TableCell>
                  <TableCell>
                    <StatusBadge status={enr.status} />
                  </TableCell>
                  <TableCell>{Math.round(enr.progress * 100)}%</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(enr.enrolledAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {enr.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus.mutate({
                                enrollmentId: enr.id,
                                status: "approved",
                              })
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus.mutate({
                                enrollmentId: enr.id,
                                status: "rejected",
                              })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setDeleteId(enr.id)}
                      >
                        Delete
                      </Button>
                    </div>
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

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete Enrollment"
        description="Are you sure you want to delete this enrollment?"
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
