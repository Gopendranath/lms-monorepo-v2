"use client";

import { Construction } from "lucide-react";

interface ContentPlaceholderProps {
  title: string;
  description: string | null;
  type: string;
}

export function ContentPlaceholder({
  title,
  description,
  type,
}: ContentPlaceholderProps) {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {description ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
          {description}
        </p>
      ) : null}
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-muted/30 py-16 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Construction className="size-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">{type} viewer coming soon</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            The {type.toLowerCase()} viewer isn&apos;t ready yet. We&apos;re
            building it — check back shortly.
          </p>
        </div>
      </div>
    </div>
  );
}
