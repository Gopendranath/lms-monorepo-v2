import { notFound, redirect } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { EditOtherClient } from "./edit-other-client";
import type { ContentItem } from "@/hooks/use-contents";

interface EditOtherPageProps {
  params: Promise<{
    id: string;
    sectionId: string;
    contentId: string;
  }>;
}

export default async function EditOtherPage({ params }: EditOtherPageProps) {
  await requireAdmin();
  const { id, sectionId, contentId } = await params;

  let content: ContentItem;
  try {
    content = await serverFetch<ContentItem>(`/admin/content/${contentId}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  if (content.type !== "Other") {
    redirect(`/courses/${id}/sections/${sectionId}`);
  }

  return (
    <EditOtherClient courseId={id} sectionId={sectionId} content={content} />
  );
}
