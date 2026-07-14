import { notFound } from "next/navigation";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { makeQueryClient } from "@/lib/query-client";
import { queryKeys } from "@/hooks/query-keys";
import { SectionDetailClient } from "./section-detail-client";
import type { Section } from "@/hooks/use-courses";

interface SectionDetailPageProps {
  params: Promise<{ id: string; sectionId: string }>;
}

export default async function SectionDetailPage({
  params,
}: SectionDetailPageProps) {
  await requireAdmin();
  const { id, sectionId } = await params;

  const queryClient = makeQueryClient();

  try {
    await Promise.all([
      queryClient.prefetchQuery({
        queryKey: queryKeys.sections.detail(id, sectionId),
        queryFn: () =>
          serverFetch<Section>(`/admin/courses/${id}/sections/${sectionId}`),
      }),
      queryClient.prefetchQuery({
        queryKey: queryKeys.contents.list(id, sectionId, { limit: 100 }),
        queryFn: () =>
          serverFetch<{
            content: Section["contents"];
            total: number;
            page: number;
            limit: number;
          }>(`/admin/courses/${id}/sections/${sectionId}/contents`, {
            params: { limit: 100 },
          }),
      }),
    ]);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SectionDetailClient courseId={id} sectionId={sectionId} />
    </HydrationBoundary>
  );
}
