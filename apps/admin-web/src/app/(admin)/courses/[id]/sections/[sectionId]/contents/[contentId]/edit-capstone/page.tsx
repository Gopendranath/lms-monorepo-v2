import { notFound, redirect } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { EditCapstoneClient } from "./edit-capstone-client";
import type { ContentItem } from "@/hooks/use-contents";

interface EditCapstonePageProps {
  params: Promise<{
    id: string;
    sectionId: string;
    contentId: string;
  }>;
}

export default async function EditCapstonePage({
  params,
}: EditCapstonePageProps) {
  await requireAdmin();
  const { id, sectionId, contentId } = await params;

  let content: ContentItem;
  try {
    content = await serverFetch<ContentItem>(`/admin/content/${contentId}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  if (content.type !== "Capstone") {
    redirect(`/courses/${id}/sections/${sectionId}`);
  }

  return (
    <EditCapstoneClient courseId={id} sectionId={sectionId} content={content} />
  );
}
