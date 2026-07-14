"use client";

import { Paperclip } from "lucide-react";
import { FileBundleView } from "@/components/file-bundle-view";
import type { ContentView } from "@/lib/types";

interface SupplementaryContentViewProps {
  content: ContentView["content"];
}

export function SupplementaryContentView({
  content,
}: SupplementaryContentViewProps) {
  return (
    <FileBundleView
      content={content}
      files={content.supplements}
      descriptionIcon={<Paperclip className="size-4" />}
      descriptionTitle="Supplementary notes"
      descriptionDescription="Extra reading and reference material for this lesson."
      filesTitle="Downloads"
      filesDescription="Reference files attached to this lesson."
      emptyMessage="No supplementary files attached to this lesson."
    />
  );
}
