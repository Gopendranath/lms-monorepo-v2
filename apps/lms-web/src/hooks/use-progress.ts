"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";

export interface ProgressUpdateInput {
  completed: boolean;
  score?: number | null;
}

const progressKey = (contentId: string) =>
  ["content-progress", contentId] as const;

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 403)
      return "You don't have permission to update progress";
    if (err.status === 404) return "Content not found";
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export interface ContentProgressResult {
  progress: {
    completed: boolean;
    completedAt: string | null;
    score: number | null;
  };
  percent: number;
}

export function useUpdateProgress(contentId: string) {
  return useMutation({
    mutationFn: (input: ProgressUpdateInput) =>
      api(
        `/lms/courses/_/content/${contentId}/progress`,
      ).post<ContentProgressResult>(input),
  });
}

export interface QuizScoreInput {
  score: number;
  totalPoints: number;
  earnedPoints: number;
  passed: boolean;
  answers: Array<{
    questionId: string;
    questionType: string;
    correct: boolean;
    earned: number;
    possible: number;
  }>;
}

export interface QuizScoreResult {
  score: {
    id: string;
    score: number;
    createdAt: string;
  };
}

export function useCreateQuizScore(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: QuizScoreInput) =>
      api(
        `/lms/courses/_/content/${contentId}/quiz-scores`,
      ).post<QuizScoreResult>(input),
    onSuccess: (data) => {
      // Invalidate the content-progress query so any consumer that
      // re-fetches after the attempt sees ``completed = true`` for
      // passing runs.
      void queryClient.invalidateQueries({
        queryKey: progressKey(contentId),
      });
      toast.success(`Score recorded: ${Math.round(data.score.score)}%`);
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Failed to record quiz attempt"));
    },
  });
}
