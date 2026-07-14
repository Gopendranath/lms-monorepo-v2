"use client";

import { Download, FileText } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import type { ContentViewFile } from "@/lib/types";

function humanSize(value: string | number | null | undefined): string {
  if (value == null) return "";
  const bytes = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

interface DownloadsListProps {
  files: ContentViewFile[];
  emptyMessage?: string;
}

export function DownloadsList({ files, emptyMessage }: DownloadsListProps) {
  if (files.length === 0) {
    return (
      <p className="rounded-md border border-dashed bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
        {emptyMessage ?? "No files attached."}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <li
          key={f.id}
          className="flex items-center gap-3 rounded-md border bg-card p-3"
        >
          <div className="flex size-9 items-center justify-center rounded-md bg-muted">
            <FileText className="size-4 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {f.filename ?? "Untitled file"}
            </p>
            <p className="text-xs text-muted-foreground">
              {[f.filetype, humanSize(f.size)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            render={
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                download={f.filename ?? undefined}
              />
            }
          >
            <Download className="mr-1.5 size-4" />
            Download
          </Button>
        </li>
      ))}
    </ul>
  );
}
