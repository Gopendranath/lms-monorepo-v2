"use client";

import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { MarkdownView } from "@/components/markdown-view";
import { DownloadsList } from "@/components/downloads-list";
import { MarkCompleteButton } from "@/components/mark-complete-button";
import type { ContentView, ContentViewFile } from "@/lib/types";

export interface FileBundleViewProps {
  content: ContentView["content"];
  files: ContentViewFile[];
  descriptionIcon: ReactNode;
  descriptionTitle: string;
  descriptionDescription: string;
  filesTitle: string;
  filesDescription: string;
  emptyMessage: string;
}

/**
 * Shared layout for "text description + list of downloadable files"
 * content types (Supplementary, Other). Renders the description
 * markdown (if any), a downloads list, and a mark-complete action.
 */
export function FileBundleView({
  content,
  files,
  descriptionIcon,
  descriptionTitle,
  descriptionDescription,
  filesTitle,
  filesDescription,
  emptyMessage,
}: FileBundleViewProps) {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>

      {content.description ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
          {content.description}
        </p>
      ) : null}

      {content.markdownUrl ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              {descriptionIcon} {descriptionTitle}
            </CardTitle>
            <CardDescription>{descriptionDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <MarkdownView url={content.markdownUrl} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" /> {filesTitle}
          </CardTitle>
          <CardDescription>{filesDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <DownloadsList files={files} emptyMessage={emptyMessage} />
        </CardContent>
      </Card>

      <div className="flex items-center justify-end">
        <MarkCompleteButton
          contentId={content.id}
          completed={content.progress?.completed ?? false}
          completedAt={content.progress?.completedAt ?? null}
        />
      </div>
    </div>
  );
}
