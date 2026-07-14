import { notFound, redirect } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { EditSupplementaryClient } from "./edit-supplementary-client";
import type { ContentItem } from "@/hooks/use-contents";

interface EditSupplementaryPageProps {
  params: Promise<{
    id: string;
    sectionId: string;
    contentId: string;
  }>;
}

export default async function EditSupplementaryPage({
  params,
}: EditSupplementaryPageProps) {
  await requireAdmin();
  const { id, sectionId, contentId } = await params;

  let content: ContentItem;
  try {
    content = await serverFetch<ContentItem>(`/admin/content/${contentId}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  if (content.type !== "Supplementary") {
    redirect(`/courses/${id}/sections/${sectionId}`);
  }

  return (
    <EditSupplementaryClient
      courseId={id}
      sectionId={sectionId}
      content={content}
    />
  );
}
