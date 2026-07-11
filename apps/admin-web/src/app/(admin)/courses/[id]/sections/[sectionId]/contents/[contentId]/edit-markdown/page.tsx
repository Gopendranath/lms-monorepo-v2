import { notFound, redirect } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { EditMarkdownClient } from "./edit-markdown-client";
import type { ContentItem } from "@/hooks/use-contents";

interface EditMarkdownPageProps {
  params: Promise<{
    id: string;
    sectionId: string;
    contentId: string;
  }>;
}

export default async function EditMarkdownPage({
  params,
}: EditMarkdownPageProps) {
  const { id, sectionId, contentId } = await params;

  let content: ContentItem;
  try {
    content = await serverFetch<ContentItem>(`/admin/content/${contentId}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  if (content.type !== "Text") {
    redirect(`/courses/${id}/sections/${sectionId}`);
  }

  return (
    <EditMarkdownClient courseId={id} sectionId={sectionId} content={content} />
  );
}
