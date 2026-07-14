import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { AddContentClient } from "./add-content-client";
import type { Section } from "@/hooks/use-courses";

interface AddContentPageProps {
  params: Promise<{ id: string; sectionId: string }>;
}

export default async function AddContentPage({ params }: AddContentPageProps) {
  await requireAdmin();
  const { id, sectionId } = await params;

  let section: Section;
  try {
    section = await serverFetch<Section>(
      `/admin/courses/${id}/sections/${sectionId}`,
    );
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href={`/courses/${id}/sections/${sectionId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Section
        </Link>
      </div>
      <AddContentClient
        courseId={id}
        sectionId={sectionId}
        sectionTitle={section.title}
      />
    </div>
  );
}
