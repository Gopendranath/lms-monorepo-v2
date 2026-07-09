"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type UploadStatus =
  "queued" | "uploading" | "processing" | "done" | "error" | "cancelled";

export interface UploadTask {
  id: string;
  courseId: string;
  sectionId: string;
  filename: string;
  size: number;
  filetype: string;
  status: UploadStatus;
  uploadProgress: number; // 0..100
  processingProgress: number; // 0..100
  contentId?: string;
  error?: string;
  startedAt: number;
  finishedAt?: number;
}

interface UploadStoreState {
  tasks: Record<string, UploadTask>;
  addTask: (task: UploadTask) => void;
  patchTask: (id: string, patch: Partial<UploadTask>) => void;
  removeTask: (id: string) => void;
  clearFinished: (olderThanMs?: number) => void;
}

export const useUploadStore = create<UploadStoreState>()(
  persist(
    (set) => ({
      tasks: {},
      addTask: (task) =>
        set((state) => ({ tasks: { ...state.tasks, [task.id]: task } })),
      patchTask: (id, patch) =>
        set((state) => {
          const existing = state.tasks[id];
          if (!existing) return state;
          return {
            tasks: { ...state.tasks, [id]: { ...existing, ...patch } },
          };
        }),
      removeTask: (id) =>
        set((state) => {
          const next = { ...state.tasks };
          delete next[id];
          return { tasks: next };
        }),
      clearFinished: (olderThanMs = 0) =>
        set((state) => {
          const cutoff = Date.now() - olderThanMs;
          const next: Record<string, UploadTask> = {};
          for (const [id, task] of Object.entries(state.tasks)) {
            const isFinished =
              task.status === "done" ||
              task.status === "error" ||
              task.status === "cancelled";
            if (isFinished && (task.finishedAt ?? 0) < cutoff) continue;
            next[id] = task;
          }
          return { tasks: next };
        }),
    }),
    {
      name: "lms.admin.uploads.v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ tasks: state.tasks }),
    },
  ),
);

export function isActive(status: UploadStatus): boolean {
  return (
    status === "queued" || status === "uploading" || status === "processing"
  );
}
