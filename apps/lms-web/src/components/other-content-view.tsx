"use client";

import { Layers } from "lucide-react";
import { FileBundleView } from "@/components/file-bundle-view";
import type { ContentView } from "@/lib/types";

interface OtherContentViewProps {
  content: ContentView["content"];
}

export function OtherContentView({ content }: OtherContentViewProps) {
  return (
    <FileBundleView
      content={content}
      files={content.others}
      descriptionIcon={<Layers className="size-4" />}
      descriptionTitle="About this content"
      descriptionDescription="Read the description, then grab any attached files."
      filesTitle="Downloads"
      filesDescription="Files shared with this content."
      emptyMessage="No files attached to this content."
    />
  );
}
