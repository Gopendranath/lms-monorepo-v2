import { notFound } from "next/navigation";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { SectionDetailClient } from "./section-detail-client";
import type { Section } from "@/hooks/use-courses";
import type { ContentItem } from "@/hooks/use-contents";

interface SectionDetailPageProps {
  params: Promise<{ id: string; sectionId: string }>;
}

export default async function SectionDetailPage({
  params,
}: SectionDetailPageProps) {
  const { id, sectionId } = await params;

  let section: Section;
  let initialContents: {
    content: ContentItem[];
    total: number;
    page: number;
    limit: number;
  };
  try {
    [section, initialContents] = await Promise.all([
      serverFetch<Section>(`/admin/courses/${id}/sections/${sectionId}`),
      serverFetch<{
        content: ContentItem[];
        total: number;
        page: number;
        limit: number;
      }>(`/admin/courses/${id}/sections/${sectionId}/contents`, {
        params: { limit: 100 },
      }),
    ]);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <SectionDetailClient
      courseId={id}
      sectionId={sectionId}
      initialSection={section}
      initialContents={initialContents}
    />
  );
}
