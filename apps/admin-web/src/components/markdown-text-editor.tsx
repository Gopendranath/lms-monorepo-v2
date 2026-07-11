"use client";

import { useRef, useState } from "react";
import { Download, Eye, Loader2, Pencil, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Tabs, TabsList, TabsTrigger } from "@lms/ui/components/tabs";
import { Textarea } from "@lms/ui/components/textarea";
import { cn } from "@lms/ui/lib/utils";

type Mode = "raw" | "preview";

export interface MarkdownTextEditorProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  rows?: number;
  placeholder?: string;
  id?: string;
  minHeightClass?: string;
}

export function MarkdownTextEditor({
  value,
  onChange,
  disabled = false,
  rows = 24,
  placeholder,
  id,
  minHeightClass = "min-h-[480px]",
}: MarkdownTextEditorProps) {
  const [mode, setMode] = useState<Mode>("raw");

  return (
    <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
      <TabsList className="h-7 w-fit p-0.5">
        <TabsTrigger
          value="raw"
          className="cursor-pointer gap-1 px-2 py-0.5 text-xs"
        >
          <Pencil className="size-3" /> Raw
        </TabsTrigger>
        <TabsTrigger
          value="preview"
          className="cursor-pointer gap-1 px-2 py-0.5 text-xs"
        >
          <Eye className="size-3" /> Preview
        </TabsTrigger>
      </TabsList>
      <div className="mt-3">
        {mode === "raw" ? (
          <Textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={rows}
            className="font-mono text-sm"
            placeholder={placeholder}
            disabled={disabled}
          />
        ) : (
          <div
            className={cn("rounded-md border bg-muted/20 p-4", minHeightClass)}
          >
            {value.trim().length === 0 ? (
              <p className="text-sm italic text-muted-foreground">
                Empty. Switch to Raw to add content.
              </p>
            ) : (
              <article className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {value}
                </ReactMarkdown>
              </article>
            )}
          </div>
        )}
      </div>
    </Tabs>
  );
}

// ──────────────────────────────────────────
// Rich description field (write / load file / load URL)
// ──────────────────────────────────────────

const MAX_DESCRIPTION_FILE_BYTES = 1 * 1024 * 1024; // 1 MB

export interface RichDescriptionFieldProps {
  value: string;
  onChange: (next: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  rows?: number;
}

export function RichDescriptionField({
  value,
  onChange,
  id,
  placeholder,
  disabled = false,
  rows = 12,
}: RichDescriptionFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [fetching, setFetching] = useState(false);

  function setNext(next: string) {
    setError(null);
    onChange(next);
  }

  async function handleFileSelect(file: File) {
    if (file.size > MAX_DESCRIPTION_FILE_BYTES) {
      setError(
        `File too large (max 1 MB, got ${(file.size / 1024 / 1024).toFixed(2)} MB)`,
      );
      return;
    }
    try {
      const text = await file.text();
      setNext(text);
    } catch {
      setError("Failed to read file");
    }
  }

  async function handleUrlLoad() {
    const url = urlInput.trim();
    if (!url) return;
    setError(null);
    setFetching(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setNext(text);
      setUrlInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch URL");
    } finally {
      setFetching(false);
    }
  }

  return (
    <div className="space-y-3">
      <MarkdownTextEditor
        value={value}
        onChange={setNext}
        id={id}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
      />

      <div className="relative">
        <div className="absolute inset-0 flex items-center" aria-hidden>
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            or load from
          </span>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            disabled={disabled}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileSelect(file);
              e.target.value = "";
            }}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm shadow-sm file:mr-3 file:rounded file:border-0 file:bg-muted file:px-2 file:py-0.5 file:text-xs file:font-medium file:text-foreground hover:bg-muted/30 disabled:opacity-50"
          />
          <p className="text-[10px] text-muted-foreground">
            Reads the file content into the editor above.
          </p>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://... markdown URL"
              disabled={disabled || fetching}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleUrlLoad();
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleUrlLoad()}
              disabled={disabled || fetching || !urlInput.trim()}
            >
              {fetching ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Download className="mr-1 size-3" />
              )}
              Load
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Fetches the URL and loads its content into the editor.
          </p>
        </div>
      </div>

      {value.length > 0 && !disabled && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setNext("")}
            title="Clear description"
          >
            <X className="mr-1 size-3" /> Clear
          </Button>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
