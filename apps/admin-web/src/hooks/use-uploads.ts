"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";

export type UploadKind =
  | "video-source"
  | "video-playlist"
  | "video-thumbnail"
  | "video-material"
  | "subtitle"
  | "transcription"
  | "text-markdown"
  | "quiz-json"
  | "capstone-config"
  | "content-markdown"
  | "attachment"
  | "supplement"
  | "other"
  | "course-cover"
  | "course-thumbnail";

const MULTIPART_THRESHOLD = 50 * 1024 * 1024; // 50 MB

export interface UploadedFile {
  filename: string;
  size: number;
  filetype: string;
  url: string;
}

interface PresignSingleResponse {
  mode: "single";
  key: string;
  uploadUrl: string;
  publicUrl: string;
  expiresIn: number;
}

interface PresignMultipartResponse {
  mode: "multipart";
  key: string;
  uploadId: string;
  publicUrl: string;
  partSize: number;
  totalParts: number;
  parts: { partNumber: number; url: string }[];
}

type PresignResponse = PresignSingleResponse | PresignMultipartResponse;

async function putFile(
  uploadUrl: string,
  publicUrl: string,
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<string> {
  if (onProgress) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl, true);
      xhr.setRequestHeader(
        "Content-Type",
        file.type || "application/octet-stream",
      );
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded, e.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else
          reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(file);
    });
    return publicUrl;
  }
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return publicUrl;
}

async function uploadMultipart(
  res: PresignMultipartResponse,
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<string> {
  const parts: { ETag: string; PartNumber: number }[] = [];
  let uploaded = 0;
  for (const part of res.parts) {
    const start = (part.partNumber - 1) * res.partSize;
    const end = Math.min(start + res.partSize, file.size);
    const blob = file.slice(start, end);
    const xhr = new XMLHttpRequest();
    const etag = await new Promise<string>((resolve, reject) => {
      xhr.open("PUT", part.url, true);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress?.(uploaded + e.loaded, file.size);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const header = xhr.getResponseHeader("ETag") ?? "";
          resolve(header.replace(/"/g, ""));
        } else {
          reject(new Error(`Part ${part.partNumber} failed: ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.send(blob);
    });
    parts.push({ ETag: etag, PartNumber: part.partNumber });
    uploaded = end;
    onProgress?.(uploaded, file.size);
  }
  const out = await api("/admin/uploads/multipart/complete").post<{
    publicUrl: string;
  }>({
    key: res.key,
    uploadId: res.uploadId,
    parts,
  });
  return out.publicUrl;
}

export interface UploadOptions {
  kind: UploadKind;
  onProgress?: (loaded: number, total: number) => void;
}

export function useFileUpload() {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (file: File, opts: UploadOptions): Promise<UploadedFile | null> => {
      setUploading(true);
      setProgress(0);
      try {
        const presigned = await api("/admin/uploads/presign").post<
          | PresignResponse
          | (PresignSingleResponse & { mode: "single" })
          | (PresignMultipartResponse & { mode: "multipart" })
        >({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          size: file.size,
          kind: opts.kind,
        });

        const handleProgress = (loaded: number, total: number) => {
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
          setProgress(pct);
          opts.onProgress?.(loaded, total);
        };

        const url =
          presigned.mode === "single"
            ? await putFile(
                presigned.uploadUrl,
                presigned.publicUrl,
                file,
                handleProgress,
              )
            : await uploadMultipart(presigned, file, handleProgress);

        return {
          filename: file.name,
          size: file.size,
          filetype: file.type || "application/octet-stream",
          url,
        };
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
        return null;
      } finally {
        setUploading(false);
        setProgress(0);
      }
    },
    [],
  );

  return { upload, progress, uploading };
}

export async function deleteUpload(url: string): Promise<void> {
  try {
    await api("/admin/uploads/").delete({ url });
  } catch (err) {
    console.warn("[uploads] delete failed for", url, err);
  }
}

export { MULTIPART_THRESHOLD };
