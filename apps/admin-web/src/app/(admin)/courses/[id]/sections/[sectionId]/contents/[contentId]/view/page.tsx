import { notFound } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { ViewContentClient } from "./view-content-client";
import type { ContentItem } from "@/hooks/use-contents";

interface ViewContentPageProps {
  params: Promise<{
    id: string;
    sectionId: string;
    contentId: string;
  }>;
}

export default async function ViewContentPage({
  params,
}: ViewContentPageProps) {
  await requireAdmin();
  const { id, sectionId, contentId } = await params;
  let content: ContentItem;
  try {
    content = await serverFetch<ContentItem>(`/admin/content/${contentId}`);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }
  return (
    <ViewContentClient
      courseId={id}
      sectionId={sectionId}
      initialContent={content}
    />
  );
}
