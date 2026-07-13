"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./query-keys";

export type VideoProcessingStatus =
  "missing" | "queued" | "active" | "completed" | "failed";

export type VideoProcessingPoll = {
  status: VideoProcessingStatus;
  progress: number;
  error: string | null;
  result: {
    contentId: string;
    playlistUrl: string | null;
    thumbnailUrl?: string | null;
    spriteUrl?: string | null;
    spriteVttUrl?: string | null;
    captionsUrl?: string | null;
    transcriptTextUrl?: string | null;
    durationMs: number;
    language?: string | null;
  } | null;
};

/**
 * Polls the server for the current state of a video content's Modal
 * pipeline. Refetch interval is 2 s while the job is in flight; switches
 * to a much longer interval (or stopped) once the pipeline reaches a
 * terminal state.
 */
export function useVideoProcessing(
  contentId: string | null,
  options?: { enabled?: boolean },
) {
  const enabled = (options?.enabled ?? true) && Boolean(contentId);
  return useQuery<VideoProcessingPoll>({
    queryKey: contentId
      ? queryKeys.contents.processing(contentId)
      : ["contents", "processing", "disabled"],
    enabled,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 5_000;
      if (data.status === "completed" || data.status === "failed") {
        return false; // stop polling on terminal state
      }
      return 5_000;
    },
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!contentId) throw new Error("contentId is required");
      const res = await fetch(`/api/v1/admin/content/${contentId}/processing`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Processing status failed: ${res.status}`);
      }
      const json = (await res.json()) as {
        success: boolean;
        data: VideoProcessingPoll;
      };
      return json.data;
    },
  });
}
