"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@lms/ui/lib/utils";

interface MarkdownViewProps {
  url: string;
  className?: string;
  /**
   * Optional element to render instead of the source body. When set
   * the URL is not fetched (used when the caller already has the
   * markdown text, e.g. when previewing a local draft).
   */
  source?: string;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

export function MarkdownView({ url, className, source }: MarkdownViewProps) {
  const [text, setText] = useState<string | null>(source ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(source == null);

  useEffect(() => {
    if (source != null) {
      setText(source);
      setLoading(false);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchText(url)
      .then((body) => {
        if (cancelled) return;
        setText(body);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [url, source]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Loading content…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-medium">Failed to load content</p>
          <p className="text-xs text-destructive/80">{error}</p>
        </div>
      </div>
    );
  }

  if (!text || text.trim().length === 0) {
    return (
      <p className="rounded-md border border-dashed bg-muted/30 px-3 py-6 text-center text-sm text-muted-foreground">
        No content yet.
      </p>
    );
  }

  return (
    <div
      className={cn(
        "prose prose-sm max-w-none text-foreground",
        "prose-headings:font-semibold prose-headings:tracking-tight",
        "prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg",
        "prose-p:leading-relaxed prose-p:my-3",
        "prose-a:text-primary prose-a:underline prose-a:underline-offset-2 hover:prose-a:text-foreground",
        "prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:text-xs",
        "prose-pre:rounded-md prose-pre:bg-muted/70 prose-pre:p-3",
        "prose-blockquote:border-l-primary prose-blockquote:text-muted-foreground",
        "prose-ul:my-3 prose-ol:my-3 prose-li:my-0.5",
        "prose-table:text-sm",
        "prose-img:rounded-md",
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}
