"use client";

import { useState } from "react";
import { Clock, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Textarea } from "@lms/ui/components/textarea";
import { cn } from "@lms/ui/lib/utils";
import {
  useCreateNote,
  useDeleteNote,
  useNotes,
  useUpdateNote,
  type NoteInput,
} from "@/hooks/use-notes";
import type { ContentNote } from "@/lib/types";

interface NotesPanelProps {
  contentId: string;
  currentTimeMs: number;
  onSeek?: (seconds: number) => void;
}

function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}`;
}

export function NotesPanel({
  contentId,
  currentTimeMs,
  onSeek,
}: NotesPanelProps) {
  const { data: notes = [], isLoading } = useNotes(contentId);
  const create = useCreateNote(contentId);
  const update = useUpdateNote(contentId);
  const remove = useDeleteNote(contentId);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base">Notes</CardTitle>
        <span className="text-xs text-muted-foreground">
          {notes.length} {notes.length === 1 ? "note" : "notes"}
        </span>
      </CardHeader>
      <CardContent className="space-y-4">
        <NewNoteForm
          defaultTimestampSec={Math.floor(currentTimeMs / 1000)}
          isSaving={create.isPending}
          onSubmit={(input) => create.mutate(input)}
        />

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Loading notes…
          </div>
        ) : notes.length === 0 ? (
          <p className="rounded-md border border-dashed bg-muted/30 px-3 py-6 text-center text-sm text-muted-foreground">
            No notes yet. Capture a thought or pin one to a moment in the video.
          </p>
        ) : (
          <ul className="space-y-2">
            {notes.map((n) => (
              <NoteRow
                key={n.id}
                note={n}
                isUpdating={
                  update.isPending && update.variables?.noteId === n.id
                }
                isDeleting={remove.isPending && remove.variables === n.id}
                onUpdate={(input) => update.mutate({ noteId: n.id, input })}
                onDelete={() => remove.mutate(n.id)}
                onSeek={onSeek}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function NewNoteForm({
  defaultTimestampSec,
  isSaving,
  onSubmit,
}: {
  defaultTimestampSec: number;
  isSaving: boolean;
  onSubmit: (input: NoteInput) => void;
}) {
  const [text, setText] = useState("");
  const [pinned, setPinned] = useState(false);
  const [timestamp, setTimestamp] = useState<number | null>(null);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    onSubmit({
      text: trimmed,
      timestampSec: pinned ? (timestamp ?? defaultTimestampSec) : null,
    });
    setText("");
    setPinned(false);
    setTimestamp(null);
  };

  return (
    <div className="space-y-2 rounded-md border bg-card p-3">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a note…"
        className="min-h-20 resize-y"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSubmit();
          }
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={pinned}
            onChange={(e) => {
              setPinned(e.target.checked);
              if (e.target.checked && timestamp == null) {
                setTimestamp(defaultTimestampSec);
              }
            }}
            className="size-3.5 rounded border-input"
          />
          <Clock className="size-3" />
          Pin to
          {pinned ? (
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9:]*"
              value={timestamp != null ? formatTimestamp(timestamp) : ""}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (raw === "") {
                  setTimestamp(null);
                  return;
                }
                const parts = raw.split(":").map((p) => Number(p));
                if (parts.some((p) => Number.isNaN(p))) return;
                const [h = 0, m = 0, s = 0] = parts;
                setTimestamp(h * 3600 + m * 60 + s);
              }}
              className="w-20 rounded border bg-background px-1.5 py-0.5 font-mono text-xs"
              aria-label="Pin timestamp"
            />
          ) : (
            <span className="font-mono">
              {formatTimestamp(defaultTimestampSec)}
            </span>
          )}
        </label>
        <Button
          size="sm"
          disabled={text.trim().length === 0 || isSaving}
          onClick={handleSubmit}
        >
          {isSaving ? (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Plus className="mr-1.5 size-3.5" />
          )}
          Save
        </Button>
      </div>
    </div>
  );
}

function NoteRow({
  note,
  isUpdating,
  isDeleting,
  onUpdate,
  onDelete,
  onSeek,
}: {
  note: ContentNote;
  isUpdating: boolean;
  isDeleting: boolean;
  onUpdate: (input: NoteInput) => void;
  onDelete: () => void;
  onSeek?: (seconds: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);
  const [pinned, setPinned] = useState(note.timestampSec != null);
  const [timestamp, setTimestamp] = useState<number | null>(note.timestampSec);

  const handleSave = () => {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    onUpdate({
      text: trimmed,
      timestampSec: pinned ? timestamp : null,
    });
    setEditing(false);
  };

  const handleCancel = () => {
    setText(note.text);
    setPinned(note.timestampSec != null);
    setTimestamp(note.timestampSec);
    setEditing(false);
  };

  return (
    <li
      className={cn(
        "group rounded-md border bg-card p-3 text-sm transition-opacity",
        (isUpdating || isDeleting) && "opacity-60",
      )}
    >
      {editing ? (
        <div className="space-y-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-20 resize-y"
            autoFocus
          />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => {
                setPinned(e.target.checked);
                if (e.target.checked && timestamp == null) {
                  setTimestamp(note.timestampSec ?? 0);
                }
              }}
              className="size-3.5 rounded border-input"
            />
            <Clock className="size-3" />
            Pin to
            {pinned ? (
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9:]*"
                value={timestamp != null ? formatTimestamp(timestamp) : ""}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (raw === "") {
                    setTimestamp(null);
                    return;
                  }
                  const parts = raw.split(":").map((p) => Number(p));
                  if (parts.some((p) => Number.isNaN(p))) return;
                  const [h = 0, m = 0, s = 0] = parts;
                  setTimestamp(h * 3600 + m * 60 + s);
                }}
                className="w-20 rounded border bg-background px-1.5 py-0.5 font-mono text-xs"
                aria-label="Pin timestamp"
              />
            ) : null}
          </label>
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={handleCancel}
              disabled={isUpdating}
            >
              <X className="mr-1.5 size-3.5" />
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={text.trim().length === 0 || isUpdating}
            >
              {isUpdating ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : null}
              Save
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2">
          {note.timestampSec != null ? (
            <button
              type="button"
              onClick={() => onSeek?.(note.timestampSec!)}
              className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
              title="Jump to this moment"
            >
              <Clock className="size-3" />
              {formatTimestamp(note.timestampSec)}
            </button>
          ) : null}
          <p className="min-w-0 flex-1 whitespace-pre-line break-words text-foreground/90">
            {note.text}
          </p>
          <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <Button
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => setEditing(true)}
              aria-label="Edit note"
              disabled={isDeleting}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-7 text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label="Delete note"
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
