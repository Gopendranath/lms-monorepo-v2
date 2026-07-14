"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { ContentNote } from "@/lib/types";

export interface NoteInput {
  text: string;
  timestampSec?: number | null;
}

const notesKey = (contentId: string) => ["content-notes", contentId] as const;

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 403)
      return "You don't have permission to modify this note";
    if (err.status === 404) return "Note not found";
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function useNotes(contentId: string) {
  return useQuery({
    queryKey: notesKey(contentId),
    queryFn: () =>
      api(`/lms/courses/_/content/${contentId}/notes`).get<{
        notes: ContentNote[];
      }>(),
    select: (d) => d.notes,
  });
}

export function useCreateNote(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NoteInput) =>
      api(`/lms/courses/_/content/${contentId}/notes`).post<{
        note: ContentNote;
      }>(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesKey(contentId) });
      toast.success("Note saved");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Failed to save note"));
    },
  });
}

export function useUpdateNote(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ noteId, input }: { noteId: string; input: NoteInput }) =>
      api(`/lms/courses/notes/${noteId}`).patch<{ note: ContentNote }>(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesKey(contentId) });
      toast.success("Note updated");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Failed to update note"));
    },
  });
}

export function useDeleteNote(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) =>
      api(`/lms/courses/notes/${noteId}`).delete<unknown>(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notesKey(contentId) });
      toast.success("Note deleted");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Failed to delete note"));
    },
  });
}
