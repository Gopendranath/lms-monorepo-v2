"use client";

import { useEffect, useState } from "react";
import { AlertCircle, BookOpen, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { MarkdownView } from "@/components/markdown-view";
import { MarkCompleteButton } from "@/components/mark-complete-button";
import type { ContentView } from "@/lib/types";

interface TextContentViewProps {
  content: ContentView["content"];
}

export function TextContentView({ content }: TextContentViewProps) {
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
              <BookOpen className="size-4" /> About this lesson
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView url={content.markdownUrl} />
          </CardContent>
        </Card>
      ) : null}

      {content.textUrl ? (
        <Card>
          <CardContent className="pt-4">
            <TextBody url={content.textUrl} />
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-dashed bg-muted/30 px-3 py-6 text-center text-sm text-muted-foreground">
          No text content uploaded.
        </p>
      )}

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

function TextBody({ url }: { url: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(url, { credentials: "omit" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((body) => {
        if (cancelled) return;
        setText(body);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load");
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (error) {
    return (
      <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-medium">Failed to load lesson</p>
          <p className="text-xs text-destructive/80">{error}</p>
        </div>
      </div>
    );
  }

  if (text == null) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Loading lesson…
      </div>
    );
  }

  return <MarkdownView url={url} source={text} />;
}
