"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";

export interface TimelineInput {
  title: string;
  start: string;
  end: string;
}

const TIMELINES_QUERY_KEY = ["content-timelines"] as const;

export function useUpdateTimelines(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (timelines: TimelineInput[]) =>
      api(`/lms/content/${contentId}/timelines`).patch<{ id: string }>({
        timelines,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...TIMELINES_QUERY_KEY, contentId],
      });
      toast.success("Timestamps saved");
    },
    onError: (err: Error) => {
      if (err instanceof ApiError && err.status === 403) {
        toast.error("You don't have permission to edit timestamps");
        return;
      }
      toast.error(err.message || "Failed to save timestamps");
    },
  });
}
