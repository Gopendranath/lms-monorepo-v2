"use client";

import { useEffect, useState } from "react";
import { AlertCircle, FileText, Hammer, Loader2 } from "lucide-react";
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
import type { ContentView } from "@/lib/types";

interface CapstoneContentViewProps {
  content: ContentView["content"];
}

export function CapstoneContentView({ content }: CapstoneContentViewProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{content.title}</h1>
        {content.description ? (
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
            {content.description}
          </p>
        ) : null}
      </div>

      {content.markdownUrl ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Hammer className="size-4" /> Project brief
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MarkdownView url={content.markdownUrl} />
          </CardContent>
        </Card>
      ) : null}

      {content.capstone?.configUrl ? (
        <CapstoneConfig url={content.capstone.configUrl} />
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" /> Attachments
          </CardTitle>
          <CardDescription>
            Starter files and resources for this capstone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DownloadsList
            files={content.capstone?.attachments ?? []}
            emptyMessage="No attachments for this capstone."
          />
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

interface CapstoneConfigJson {
  title?: string;
  description?: string;
  objectives?: string[];
  rubric?: Array<{ name: string; points: number }>;
  deliverables?: string[];
  estimatedHours?: number;
}

function CapstoneConfig({ url }: { url: string }) {
  const [config, setConfig] = useState<CapstoneConfigJson | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(url, { credentials: "omit" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        try {
          setConfig(JSON.parse(text));
        } catch (err) {
          throw new Error(err instanceof Error ? err.message : "Invalid JSON");
        }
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
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">Failed to load project config</p>
              <p className="text-xs text-destructive/80">{error}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!config) {
    return (
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Loading project config…
          </div>
        </CardContent>
      </Card>
    );
  }

  const rubricTotal = config.rubric?.reduce((s, r) => s + r.points, 0) ?? 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          {config.title ?? "Project details"}
        </CardTitle>
        {config.description ? (
          <CardDescription>{config.description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {config.objectives && config.objectives.length > 0 ? (
          <section className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Objectives
            </h4>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-foreground/90">
              {config.objectives.map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {config.deliverables && config.deliverables.length > 0 ? (
          <section className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Deliverables
            </h4>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-foreground/90">
              {config.deliverables.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {config.rubric && config.rubric.length > 0 ? (
          <section className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Rubric ({rubricTotal} pts)
            </h4>
            <ul className="space-y-1 text-sm">
              {config.rubric.map((r, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-1.5"
                >
                  <span>{r.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {r.points} pts
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {config.estimatedHours ? (
          <p className="text-xs text-muted-foreground">
            Estimated time: {config.estimatedHours}{" "}
            {config.estimatedHours === 1 ? "hour" : "hours"}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
