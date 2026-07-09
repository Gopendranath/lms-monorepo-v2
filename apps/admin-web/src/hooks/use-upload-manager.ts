"use client";

import { useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUploadStore, type UploadTask } from "@/stores/upload-store";
import { useFileUpload } from "@/hooks/use-uploads";
import { queryKeys } from "@/hooks/query-keys";

const PARALLEL_LIMIT = 4;
const PROCESSING_MIN_MS = 5_000;
const PROCESSING_MAX_MS = 15_000;

interface StartOptions {
  courseId: string;
  sectionId: string;
  titleFor?: (filename: string) => string;
}

function makeId(): string {
  return `up_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function useUploadManager() {
  const addTask = useUploadStore((s) => s.addTask);
  const patchTask = useUploadStore((s) => s.patchTask);
  const removeTask = useUploadStore((s) => s.removeTask);
  const { upload } = useFileUpload();
  const queryClient = useQueryClient();
  const processingTimers = useRef<Map<string, number>>(new Map());
  const uploadQueue = useRef<string[]>([]);
  const activeUploads = useRef<Set<string>>(new Set());
  const runUploadRef = useRef<(taskId: string) => Promise<void>>(
    async () => undefined,
  );

  const cancelProcessing = useCallback((id: string) => {
    const timer = processingTimers.current.get(id);
    if (timer) {
      window.clearInterval(timer);
      processingTimers.current.delete(id);
    }
  }, []);

  const pumpQueue = useCallback(async () => {
    while (activeUploads.current.size < PARALLEL_LIMIT) {
      const next = uploadQueue.current.shift();
      if (!next) return;
      activeUploads.current.add(next);
      void runUploadRef.current(next);
    }
  }, []);

  const runUpload = useCallback(
    async (taskId: string) => {
      const task = useUploadStore.getState().tasks[taskId];
      if (!task) {
        activeUploads.current.delete(taskId);
        return;
      }
      patchTask(taskId, { status: "uploading" });

      const file = taskMeta.get(taskId);
      if (!file) {
        patchTask(taskId, {
          status: "error",
          error: "File reference lost",
          finishedAt: Date.now(),
        });
        activeUploads.current.delete(taskId);
        void pumpQueue();
        return;
      }

      const result = await upload(file, {
        kind: "video-source",
        onProgress: (loaded, total) => {
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
          patchTask(taskId, { uploadProgress: pct });
        },
      });

      if (!result) {
        patchTask(taskId, {
          status: "error",
          error: "Upload failed",
          finishedAt: Date.now(),
        });
        activeUploads.current.delete(taskId);
        taskMeta.delete(taskId);
        void pumpQueue();
        return;
      }

      patchTask(taskId, {
        status: "processing",
        uploadProgress: 100,
      });

      // Create the content record so the section's content list reflects it
      // immediately, even while fake processing runs.
      try {
        const created = await fetch(
          `/api/v1/admin/courses/${task.courseId}/sections/${task.sectionId}/contents`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "Video",
              title: file.name.replace(/\.[^.]+$/, ""),
              video: {
                source: result.url,
                size: result.size,
              },
            }),
          },
        );
        if (!created.ok) {
          const body = (await created.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          throw new Error(
            body.error?.message ?? `Create failed: ${created.status}`,
          );
        }
        const json = (await created.json()) as {
          success: boolean;
          data?: { id: string };
        };
        if (json.data?.id) {
          patchTask(taskId, { contentId: json.data.id });
        }
      } catch (err) {
        patchTask(taskId, {
          status: "error",
          error: err instanceof Error ? err.message : "Content create failed",
          finishedAt: Date.now(),
        });
        activeUploads.current.delete(taskId);
        taskMeta.delete(taskId);
        void pumpQueue();
        return;
      }

      // Fake processing — 5–15 s with progress ticks.
      const duration =
        PROCESSING_MIN_MS +
        Math.floor(Math.random() * (PROCESSING_MAX_MS - PROCESSING_MIN_MS));
      const startedAt = Date.now();
      const interval = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const pct = Math.min(100, Math.round((elapsed / duration) * 100));
        patchTask(taskId, { processingProgress: pct });
        if (elapsed >= duration) {
          window.clearInterval(interval);
          processingTimers.current.delete(taskId);
          patchTask(taskId, {
            status: "done",
            processingProgress: 100,
            finishedAt: Date.now(),
          });
          activeUploads.current.delete(taskId);
          taskMeta.delete(taskId);
          queryClient.invalidateQueries({
            queryKey: queryKeys.contents.all(task.courseId, task.sectionId),
          });
          queryClient.invalidateQueries({
            queryKey: queryKeys.sections.all(task.courseId),
          });
          void pumpQueue();
        }
      }, 200);
      processingTimers.current.set(taskId, interval);
    },
    [patchTask, queryClient, upload, pumpQueue],
  );

  runUploadRef.current = runUpload;

  const startUploads = useCallback(
    async (files: File[], options: StartOptions) => {
      const newIds: string[] = [];
      for (const file of files) {
        const id = makeId();
        const task: UploadTask = {
          id,
          courseId: options.courseId,
          sectionId: options.sectionId,
          filename: file.name,
          size: file.size,
          filetype: file.type || "video/mp4",
          status: "queued",
          uploadProgress: 0,
          processingProgress: 0,
          startedAt: Date.now(),
        };
        addTask(task);
        taskMeta.set(id, file);
        newIds.push(id);
        uploadQueue.current.push(id);
      }
      void pumpQueue();
      return newIds;
    },
    [addTask, pumpQueue],
  );

  const cancelTask = useCallback(
    (id: string) => {
      cancelProcessing(id);
      const wasActive = activeUploads.current.has(id);
      activeUploads.current.delete(id);
      const idx = uploadQueue.current.indexOf(id);
      if (idx >= 0) uploadQueue.current.splice(idx, 1);
      patchTask(id, {
        status: "cancelled",
        finishedAt: Date.now(),
        error: wasActive ? "Cancelled" : undefined,
      });
      taskMeta.delete(id);
      void pumpQueue();
    },
    [cancelProcessing, patchTask, pumpQueue],
  );

  const clearFinished = useCallback(() => {
    for (const id of processingTimers.current.keys()) {
      cancelProcessing(id);
    }
    processingTimers.current.clear();
    useUploadStore.getState().clearFinished();
  }, [cancelProcessing]);

  const dismissTask = useCallback(
    (id: string) => {
      const task = useUploadStore.getState().tasks[id];
      if (
        task &&
        (task.status === "uploading" || task.status === "processing")
      ) {
        return; // can't dismiss while in-flight
      }
      cancelProcessing(id);
      removeTask(id);
      taskMeta.delete(id);
    },
    [cancelProcessing, removeTask],
  );

  return { startUploads, cancelTask, dismissTask, clearFinished };
}

// File references live outside Zustand state because File objects don't
// serialize. They are keyed by task id and cleared when the task finishes.
const taskMeta = new Map<string, File>();
