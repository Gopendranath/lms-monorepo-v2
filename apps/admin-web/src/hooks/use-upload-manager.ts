"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUploadStore, type UploadTask } from "@/stores/upload-store";
import { useFileUpload } from "@/hooks/use-uploads";
import { queryKeys } from "@/hooks/query-keys";

const PARALLEL_LIMIT = 4;

interface StartOptions {
  courseId: string;
  sectionId: string;
  titleFor?: (filename: string) => string;
}

function makeId(): string {
  return `up_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/**
 * Fire-and-forget POST of a single breadcrumb line to the server's
 * debug sink, which appends to ``tmp/debug/client.log``. We don't await
 * the response — the polling loop shouldn't stall on logging — and we
 * swallow network errors so an offline backend can't break the UI.
 */
function postDebugLog(message: string): void {
  void fetch("/api/v1/debug/log", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  }).catch(() => undefined);
}

export function useUploadManager() {
  const addTask = useUploadStore((s) => s.addTask);
  const patchTask = useUploadStore((s) => s.patchTask);
  const removeTask = useUploadStore((s) => s.removeTask);
  const { upload } = useFileUpload();
  const queryClient = useQueryClient();
  const activePollers = useRef<Set<string>>(new Set());
  const inflightPolls = useRef<Set<string>>(new Set());
  const uploadQueue = useRef<string[]>([]);
  const activeUploads = useRef<Set<string>>(new Set());
  const runUploadRef = useRef<(taskId: string) => Promise<void>>(
    async () => undefined,
  );

  const stopPolling = useCallback((contentId: string) => {
    activePollers.current.delete(contentId);
    inflightPolls.current.delete(contentId);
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

      // Create the content record. The server enqueues the Modal pipeline
      // job and returns the content id. From here on we poll
      // /admin/content/{id}/processing to drive the progress UI.
      let contentId: string | undefined;
      try {
        postDebugLog(`runUpload task=${taskId} POST /contents`);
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
        postDebugLog(
          `runUpload task=${taskId} POST /contents -> ${created.status} ${created.statusText}`,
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
        contentId = json.data?.id;
        if (contentId) {
          patchTask(taskId, { contentId });
          activePollers.current.add(contentId);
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

      // Release the upload slot — the Modal pipeline runs in a separate
      // worker, so the slot is no longer "uploading" anything.
      activeUploads.current.delete(taskId);
      void pumpQueue();
    },
    [patchTask, upload, pumpQueue],
  );

  runUploadRef.current = runUpload;

  // Drive the server poll for every active contentId directly from a
  // setInterval. Each tick iterates ``activePollers`` and issues one
  // fetch per id; a per-id in-flight guard prevents request pileup if
  // the server takes longer than the 1 s tick to respond. The previous
  // version tried to populate the TanStack cache via ``prefetchQuery``
  // from a useEffect whose dep was a ref read — that effect only ever
  // ran once on mount with an empty set, so the cache stayed empty and
  // the setInterval never saw data. ``useVideoProcessing`` is unused
  // here because nothing mounts a per-id query observer.
  useEffect(() => {
    const tick = async () => {
      const pollers = Array.from(activePollers.current);
      if (pollers.length === 0) return;
      await Promise.all(
        pollers.map(async (contentId) => {
          if (inflightPolls.current.has(contentId)) return;
          inflightPolls.current.add(contentId);
          try {
            const url = `/api/v1/admin/content/${contentId}/processing`;
            const res = await fetch(url, { credentials: "include" });
            if (!res.ok) return;
            const json = (await res.json()) as {
              success: boolean;
              data: {
                status: string;
                progress: number;
                error: string | null;
              };
            };
            const data = json.data;
            if (!data) return;

            const taskId = findTaskIdByContentId(contentId);
            if (!taskId) return;
            const task = useUploadStore.getState().tasks[taskId];
            if (!task) return;

            if (data.status === "completed") {
              postDebugLog(
                `content=${contentId} -> PATCH task=${taskId} status=done progress=100`,
              );
              patchTask(taskId, {
                status: "done",
                processingProgress: 100,
                finishedAt: Date.now(),
              });
              queryClient.invalidateQueries({
                queryKey: queryKeys.contents.all(task.courseId, task.sectionId),
              });
              queryClient.invalidateQueries({
                queryKey: queryKeys.sections.all(task.courseId),
              });
              stopPolling(contentId);
            } else if (data.status === "failed") {
              postDebugLog(
                `content=${contentId} -> PATCH task=${taskId} status=error error=${data.error}`,
              );
              patchTask(taskId, {
                status: "error",
                error: data.error ?? "Pipeline failed",
                finishedAt: Date.now(),
                processingProgress: data.progress,
              });
              stopPolling(contentId);
            } else {
              const pct = data.status === "missing" ? 0 : data.progress;
              postDebugLog(
                `content=${contentId} -> PATCH task=${taskId} status=${data.status} progress=${pct}`,
              );
              patchTask(taskId, { processingProgress: pct });
            }
          } catch (err) {
            postDebugLog(
              `content=${contentId} ERROR ${err instanceof Error ? err.message : String(err)}`,
            );
            // transient network blip — next tick will retry
          } finally {
            inflightPolls.current.delete(contentId);
          }
        }),
      );
    };
    void tick();
    const interval = window.setInterval(() => {
      void tick();
    }, 5_000);
    return () => window.clearInterval(interval);
  }, [patchTask, queryClient, stopPolling]);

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
      const task = useUploadStore.getState().tasks[id];
      if (task?.contentId) stopPolling(task.contentId);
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
    [patchTask, pumpQueue, stopPolling],
  );

  const clearFinished = useCallback(() => {
    for (const task of Object.values(useUploadStore.getState().tasks)) {
      if (task.contentId) stopPolling(task.contentId);
    }
    useUploadStore.getState().clearFinished();
  }, [stopPolling]);

  const dismissTask = useCallback(
    (id: string) => {
      const task = useUploadStore.getState().tasks[id];
      if (task?.contentId) stopPolling(task.contentId);
      if (
        task &&
        (task.status === "uploading" || task.status === "processing")
      ) {
        return; // can't dismiss while in-flight
      }
      removeTask(id);
      taskMeta.delete(id);
    },
    [removeTask, stopPolling],
  );

  return { startUploads, cancelTask, dismissTask, clearFinished };
}

function findTaskIdByContentId(contentId: string): string | undefined {
  const tasks = useUploadStore.getState().tasks;
  for (const [id, t] of Object.entries(tasks)) {
    if (t.contentId === contentId) return id;
  }
  return undefined;
}

// File references live outside Zustand state because File objects don't
// serialize. They are keyed by task id and cleared when the task finishes.
const taskMeta = new Map<string, File>();
