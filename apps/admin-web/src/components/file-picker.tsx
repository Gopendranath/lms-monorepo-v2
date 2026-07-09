"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Trash2, Upload, Video } from "lucide-react";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Progress } from "@lms/ui/components/progress";
import { useFileUpload, type UploadKind } from "@/hooks/use-uploads";
import type { FileDescriptor } from "@/hooks/use-contents";

interface FilePickerProps {
  value?: FileDescriptor | null;
  onChange: (file: FileDescriptor | null) => void;
  onRemove?: (file: FileDescriptor) => void;
  kind: UploadKind;
  accept?: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function FilePicker({
  value,
  onChange,
  onRemove,
  kind,
  accept,
  label,
  description,
  disabled,
}: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, progress, uploading } = useFileUpload();
  const [error, setError] = useState<string | null>(null);
  const sessionUploads = useRef<Set<string>>(new Set());

  async function handleSelect(file: File) {
    setError(null);
    const result = await upload(file, { kind });
    if (result) {
      sessionUploads.current.add(result.url);
      onChange({ ...result, size: String(result.size) });
    } else setError("Upload failed. Please try again.");
  }

  function handleRemove() {
    if (value && onRemove && sessionUploads.current.has(value.url)) {
      onRemove(value);
    }
    onChange(null);
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}

      {value ? (
        <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2">
          {kind.includes("video") ? (
            <Video className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <FileText className="size-4 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{value.filename}</p>
            <p className="truncate text-xs text-muted-foreground">
              {(Number(value.size) / (1024 * 1024)).toFixed(2)} MB ·{" "}
              {value.filetype}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled || uploading}
            onClick={handleRemove}
          >
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            type="file"
            accept={accept}
            disabled={disabled || uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleSelect(file);
              e.target.value = "";
            }}
            className="cursor-pointer"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled
            aria-label="Upload"
          >
            <Upload className="size-4" />
          </Button>
        </div>
      )}

      {uploading && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Uploading {progress}%
          </div>
          <Progress value={progress} />
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

interface FileListProps {
  files: FileDescriptor[];
  onChange: (files: FileDescriptor[]) => void;
  onRemove?: (file: FileDescriptor) => void;
  kind: UploadKind;
  accept?: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function FileListPicker({
  files,
  onChange,
  onRemove,
  kind,
  accept,
  label,
  description,
  disabled,
}: FileListProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, progress, uploading } = useFileUpload();
  const [error, setError] = useState<string | null>(null);
  const sessionUploads = useRef<Set<string>>(new Set());

  async function handleSelect(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next: FileDescriptor[] = [...files];
    for (const file of Array.from(list)) {
      const result = await upload(file, { kind });
      if (result) {
        sessionUploads.current.add(result.url);
        next.push({ ...result, size: String(result.size) });
      }
    }
    onChange(next);
  }

  function removeAt(idx: number) {
    const removed = files[idx];
    if (removed && onRemove && sessionUploads.current.has(removed.url)) {
      onRemove(removed);
    }
    onChange(files.filter((_, i) => i !== idx));
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}

      {files.length > 0 && (
        <div className="space-y-1">
          {files.map((f, idx) => (
            <div
              key={`${f.url}-${idx}`}
              className="flex items-center gap-2 rounded-md border bg-muted/30 p-2"
            >
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{f.filename}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {(Number(f.size) / (1024 * 1024)).toFixed(2)} MB ·{" "}
                  {f.filetype}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled || uploading}
                onClick={() => removeAt(idx)}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <Input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          disabled={disabled || uploading}
          onChange={(e) => handleSelect(e.target.files)}
          className="cursor-pointer"
        />
      </div>

      {uploading && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Uploading {progress}%
          </div>
          <Progress value={progress} />
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

interface LanguageMapValue {
  [language: string]: string;
}

interface LanguageMapPickerProps {
  value: LanguageMapValue;
  onChange: (value: LanguageMapValue) => void;
  onRemove?: (file: FileDescriptor) => void;
  kind: "subtitle" | "transcription";
  label: string;
  accept?: string;
  description?: string;
  disabled?: boolean;
}

export function LanguageMapPicker({
  value,
  onChange,
  onRemove,
  kind,
  label,
  accept,
  description,
  disabled,
}: LanguageMapPickerProps) {
  const { upload, progress, uploading } = useFileUpload();
  const [newLang, setNewLang] = useState("");
  const [error, setError] = useState<string | null>(null);
  const sessionUploads = useRef<Set<string>>(new Set());

  async function handleAdd(file: File) {
    if (!newLang.trim()) {
      setError("Enter a language code first");
      return;
    }
    setError(null);
    const result = await upload(file, { kind });
    if (!result) {
      setError("Upload failed");
      return;
    }
    sessionUploads.current.add(result.url);
    onChange({ ...value, [newLang.trim().toLowerCase()]: result.url });
    setNewLang("");
  }

  function removeKey(key: string) {
    const url = value[key];
    if (url && onRemove && sessionUploads.current.has(url)) {
      onRemove({
        filename: key,
        size: "0",
        filetype: "text/plain",
        url,
      });
    }
    const next: LanguageMapValue = { ...value };
    delete next[key];
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}

      {Object.entries(value).length > 0 && (
        <div className="space-y-1">
          {Object.entries(value).map(([lang, url]) => (
            <div
              key={lang}
              className="flex items-center gap-2 rounded-md border bg-muted/30 p-2"
            >
              <Badge className="font-mono text-xs uppercase">{lang}</Badge>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="truncate text-xs text-primary underline-offset-2 hover:underline"
              >
                {url}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled || uploading}
                onClick={() => removeKey(lang)}
                className="ml-auto"
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="w-32 space-y-1">
          <Input
            value={newLang}
            onChange={(e) => setNewLang(e.target.value)}
            placeholder="hi / en"
            maxLength={8}
            disabled={disabled || uploading}
          />
        </div>
        <Input
          type="file"
          accept={accept}
          disabled={disabled || uploading || !newLang.trim()}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleAdd(file);
            e.target.value = "";
          }}
          className="flex-1 cursor-pointer"
        />
      </div>

      {uploading && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Uploading {progress}%
          </div>
          <Progress value={progress} />
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
