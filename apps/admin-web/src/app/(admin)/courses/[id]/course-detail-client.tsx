"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { SectionForm } from "@/components/section-form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  useCourse,
  useSections,
  useCreateSection,
  useDeleteSection,
  useMoveSection,
  useUpdateCourse,
  useUpdateSection,
  useTogglePublish,
  type CourseDetail,
  type PaginatedSections,
  type CreateSectionInput,
  type UpdateSectionInput,
  type Section,
  type SectionMoveDirection,
} from "@/hooks/use-courses";

interface CourseDetailClientProps {
  courseId: string;
  initialCourse: CourseDetail;
  initialSections: PaginatedSections;
}

export function CourseDetailClient({
  courseId,
  initialCourse,
  initialSections,
}: CourseDetailClientProps) {
  const router = useRouter();
  const { data: course, isLoading: courseLoading } = useCourse(
    courseId,
    initialCourse,
  );
  const { data: sectionsData, isLoading: sectionsLoading } = useSections(
    courseId,
    initialSections,
  );
  const createSection = useCreateSection(courseId);
  const updateSection = useUpdateSection(courseId);
  const deleteSection = useDeleteSection(courseId);
  const moveSection = useMoveSection(courseId);
  const updateCourse = useUpdateCourse();
  const togglePublish = useTogglePublish();

  const [sectionFormOpen, setSectionFormOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [deletingSectionId, setDeletingSectionId] = useState<string | null>(
    null,
  );

  if (!course) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const sections = sectionsData?.sections ?? [];
  const totalSections = sectionsData?.total ?? 0;

  function openCreateSection() {
    setEditingSection(null);
    setSectionFormOpen(true);
  }

  async function handleCreateSection(data: CreateSectionInput) {
    await createSection.mutateAsync(data);
    setSectionFormOpen(false);
  }

  async function handleUpdateSection(data: UpdateSectionInput) {
    if (!editingSection) return;
    await updateSection.mutateAsync({
      sectionId: editingSection.id,
      data,
    });
    setSectionFormOpen(false);
    setEditingSection(null);
  }

  async function handleDeleteSection() {
    if (!deletingSectionId) return;
    await deleteSection.mutateAsync(deletingSectionId);
    setDeletingSectionId(null);
  }

  async function handleMoveSection(
    sectionId: string,
    direction: SectionMoveDirection,
  ) {
    await moveSection.mutateAsync({ sections, sectionId, direction });
  }

  async function handleToggleSectionVisibility(section: Section) {
    await updateSection.mutateAsync({
      sectionId: section.id,
      data: { isPublic: !section.isPublic },
    });
  }

  function handleTogglePublish() {
    if (!course) return;
    togglePublish.mutate({
      courseId: course.id,
      published: course.published,
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={course.title}
        description={`By ${course.author.name} • $${course.price.toFixed(2)}`}
      >
        <Button
          variant="outline"
          onClick={handleTogglePublish}
          disabled={togglePublish.isPending}
        >
          {course.published ? "Archive" : "Publish"}
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            if (confirm("Delete this course? This cannot be undone.")) {
              updateCourse.mutate(
                { courseId: course.id, data: { archived: true } },
                {
                  onSuccess: () => router.push("/courses"),
                },
              );
            }
          }}
        >
          Delete
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle>Overview</CardTitle>
              <CardDescription>
                {course._count.sections} sections • {course._count.enrollments}{" "}
                enrollments
              </CardDescription>
            </div>
            <StatusBadge
              status={
                course.published
                  ? "published"
                  : course.archived
                    ? "archived"
                    : "draft"
              }
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{course.description}</p>
          {course.coverImage && (
            <div className="text-xs text-muted-foreground">
              <span className="font-medium">Cover:</span>{" "}
              <a
                href={course.coverImage}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                {course.coverImage}
              </a>
            </div>
          )}
          {course.thumbnail && (
            <div className="text-xs text-muted-foreground">
              <span className="font-medium">Thumbnail:</span>{" "}
              <a
                href={course.thumbnail}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                {course.thumbnail}
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Sections</CardTitle>
            <CardDescription>
              {totalSections} section{totalSections === 1 ? "" : "s"} in this
              course
            </CardDescription>
          </div>
          <Button onClick={openCreateSection}>
            <Plus className="mr-2 size-4" />
            Add Section
          </Button>
        </CardHeader>
        <CardContent>
          {sectionsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : sections.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No sections yet. Add the first one to start building out the
              course content.
            </div>
          ) : (
            <div className="space-y-2">
              {sections.map((section, idx) => (
                <div
                  key={section.id}
                  className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
                >
                  <Link
                    href={`/courses/${courseId}/sections/${section.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-medium">
                        {section.title}
                      </p>
                      {section.description && (
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          {section.description}
                        </p>
                      )}
                    </div>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {section._count?.contents ?? 0} content
                    </Badge>
                    {section.isPublic ? (
                      <Badge
                        variant="default"
                        className="cursor-pointer gap-1 text-xs transition-colors hover:opacity-80"
                        onClick={(e) => {
                          e.preventDefault();
                          handleToggleSectionVisibility(section);
                        }}
                        title="Click to make private"
                      >
                        <Eye className="size-3" /> Public
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="cursor-pointer gap-1 text-xs transition-colors hover:bg-muted"
                        onClick={(e) => {
                          e.preventDefault();
                          handleToggleSectionVisibility(section);
                        }}
                        title="Click to make public"
                      >
                        <EyeOff className="size-3" /> Private
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Move to top"
                      disabled={idx === 0 || moveSection.isPending}
                      onClick={(e) => {
                        e.preventDefault();
                        handleMoveSection(section.id, "top");
                      }}
                    >
                      <ChevronsUp className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Move up"
                      disabled={idx === 0 || moveSection.isPending}
                      onClick={(e) => {
                        e.preventDefault();
                        handleMoveSection(section.id, "up");
                      }}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Move down"
                      disabled={
                        idx === sections.length - 1 || moveSection.isPending
                      }
                      onClick={(e) => {
                        e.preventDefault();
                        handleMoveSection(section.id, "down");
                      }}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Move to bottom"
                      disabled={
                        idx === sections.length - 1 || moveSection.isPending
                      }
                      onClick={(e) => {
                        e.preventDefault();
                        handleMoveSection(section.id, "bottom");
                      }}
                    >
                      <ChevronsDown className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Edit section"
                      onClick={(e) => {
                        e.preventDefault();
                        setEditingSection(section);
                        setSectionFormOpen(true);
                      }}
                    >
                      <FileText className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive"
                      onClick={(e) => {
                        e.preventDefault();
                        setDeletingSectionId(section.id);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <SectionForm
        section={editingSection}
        open={sectionFormOpen}
        onOpenChange={(open) => {
          if (!open) setEditingSection(null);
          setSectionFormOpen(open);
        }}
        onSubmit={handleCreateSection}
        onUpdate={handleUpdateSection}
        isPending={createSection.isPending || updateSection.isPending}
      />

      <ConfirmDialog
        open={!!deletingSectionId}
        onOpenChange={(open) => {
          if (!open) setDeletingSectionId(null);
        }}
        title="Delete Section"
        description="This will also delete all content within this section. This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteSection}
      />

      {courseLoading && (
        <div className="fixed bottom-4 right-4 flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
          <Loader2 className="size-3 animate-spin" />
          Updating...
        </div>
      )}
    </div>
  );
}
