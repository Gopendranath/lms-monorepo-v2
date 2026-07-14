"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { ContentViewComment } from "@/lib/types";

const commentsKey = (contentId: string) =>
  ["content-comments", contentId] as const;

export function useCreateComment(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { text: string; parentId?: string }) =>
      api(`/lms/courses/_/content/${contentId}/comments`).post<{
        comment: ContentViewComment;
      }>(vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentsKey(contentId) });
      toast.success("Comment posted");
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          toast.error("Sign in to comment");
          return;
        }
        if (err.status === 404) {
          toast.error("Content not found");
          return;
        }
      }
      toast.error(
        err instanceof Error ? err.message : "Failed to post comment",
      );
    },
  });
}
