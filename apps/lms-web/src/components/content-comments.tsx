"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CornerDownRight,
  Loader2,
  MessageSquare,
  Send,
  User as UserIcon,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@lms/ui/components/avatar";
import { Button } from "@lms/ui/components/button";
import { Textarea } from "@lms/ui/components/textarea";
import { useCreateComment } from "@/hooks/use-comments";
import type { ContentViewComment, ContentViewCommentReply } from "@/lib/types";

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string | null | undefined): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function CommentRow({
  comment,
  depth,
  contentId,
  onPosted,
}: {
  comment: ContentViewComment;
  depth: number;
  contentId: string;
  onPosted: () => void;
}) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const create = useCreateComment(contentId);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (trimmed.length === 0 || create.isPending) return;
    create.mutate(
      { text: trimmed, parentId: comment.id },
      {
        onSuccess: () => {
          setText("");
          setReplying(false);
          onPosted();
        },
      },
    );
  };

  return (
    <li>
      <div
        className="flex gap-3 rounded-md border bg-card p-3"
        style={
          depth > 0
            ? { borderLeftWidth: 3, borderLeftColor: "var(--primary)" }
            : undefined
        }
      >
        <Avatar className="size-8 shrink-0">
          <AvatarFallback className="text-xs">
            {initials(comment.user.name) || <UserIcon className="size-3.5" />}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {comment.user.name}
            </span>
            <span>{formatTime(comment.createdAt)}</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-sm">{comment.text}</p>
          {depth === 0 ? (
            <div className="mt-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => setReplying((r) => !r)}
                disabled={create.isPending}
              >
                <CornerDownRight className="mr-1 size-3" />
                {replying ? "Cancel" : "Reply"}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {replying ? (
        <div className="ml-11 mt-2 space-y-2 rounded-md border border-dashed bg-muted/30 p-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Replying to{" "}
              <span className="font-medium">{comment.user.name}</span>
            </span>
            <button
              type="button"
              onClick={() => setReplying(false)}
              className="rounded p-0.5 hover:bg-muted"
              aria-label="Cancel reply"
            >
              <X className="size-3" />
            </button>
          </div>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a reply…"
            className="min-h-16 resize-y bg-background text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            autoFocus
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={text.trim().length === 0 || create.isPending}
              onClick={handleSubmit}
            >
              {create.isPending ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Send className="mr-1.5 size-3.5" />
              )}
              Post reply
            </Button>
          </div>
        </div>
      ) : null}

      {comment.replies.length > 0 ? (
        <ul className="ml-11 mt-2 space-y-2">
          {comment.replies.map((r) => (
            <ReplyRow key={r.id} reply={r} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function ReplyRow({ reply }: { reply: ContentViewCommentReply }) {
  return (
    <li>
      <div
        className="flex gap-3 rounded-md border bg-muted/40 p-2.5"
        style={{ borderLeftWidth: 3, borderLeftColor: "var(--primary)" }}
      >
        <Avatar className="size-7 shrink-0">
          <AvatarFallback className="text-[10px]">
            {initials(reply.user.name) || <UserIcon className="size-3" />}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {reply.user.name}
            </span>
            <span>{formatTime(reply.createdAt)}</span>
          </div>
          <p className="mt-0.5 whitespace-pre-line text-sm">{reply.text}</p>
        </div>
      </div>
    </li>
  );
}

export function ContentComments({
  contentId,
  comments,
}: {
  contentId: string;
  comments: ContentViewComment[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const create = useCreateComment(contentId);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (trimmed.length === 0 || create.isPending) return;
    create.mutate(
      { text: trimmed },
      {
        onSuccess: () => {
          setText("");
          router.refresh();
        },
      },
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <MessageSquare className="size-4 text-muted-foreground" />
        <h2 className="text-lg font-semibold">
          Comments
          {comments.length > 0 ? (
            <span className="ml-1.5 text-sm font-normal text-muted-foreground">
              ({comments.length})
            </span>
          ) : null}
        </h2>
      </div>

      <div className="space-y-2 rounded-md border bg-card p-3">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Share your thoughts…"
          className="min-h-20 resize-y"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handleSubmit();
            }
          }}
        />
        <div className="flex items-center justify-between">
          <p className="text-[11px] text-muted-foreground">
            Cmd / Ctrl + Enter to post
          </p>
          <Button
            size="sm"
            disabled={text.trim().length === 0 || create.isPending}
            onClick={handleSubmit}
          >
            {create.isPending ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Send className="mr-1.5 size-3.5" />
            )}
            Post
          </Button>
        </div>
      </div>

      {comments.length === 0 ? (
        <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
          No comments yet. Be the first to start the discussion.
        </div>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <CommentRow
              key={c.id}
              comment={c}
              depth={0}
              contentId={contentId}
              onPosted={() => router.refresh()}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
