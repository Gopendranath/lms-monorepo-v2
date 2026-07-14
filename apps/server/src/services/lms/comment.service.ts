import { prisma } from "@lms/db";
import type { CommentCreateInput } from "@lms/types";
import { NotFoundError, ValidationError } from "../../lib/errors.js";

const commentSelect = {
  id: true,
  text: true,
  createdAt: true,
  user: { select: { id: true, name: true, image: true } },
} as const;

const commentWithParentSelect = {
  ...commentSelect,
  parentId: true,
} as const;

type CommentRow = {
  id: string;
  text: string;
  createdAt: Date;
  user: { id: string; name: string | null; image: string | null };
  parentId: string | null;
};

type CommentTreeNode = {
  id: string;
  text: string;
  createdAt: Date;
  user: { id: string; name: string | null; image: string | null };
  replies: Array<{
    id: string;
    text: string;
    createdAt: Date;
    user: { id: string; name: string | null; image: string | null };
  }>;
};

export async function createComment(params: {
  userId: string;
  contentId: string;
  input: CommentCreateInput;
}) {
  const content = await prisma.content.findUnique({
    where: { id: params.contentId },
    select: { id: true },
  });
  if (!content) throw new NotFoundError("Content not found");

  if (params.input.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: params.input.parentId },
      select: { id: true, contentId: true, parentId: true },
    });
    if (!parent) throw new NotFoundError("Parent comment not found");
    if (parent.contentId !== params.contentId) {
      throw new ValidationError("Parent comment belongs to different content");
    }
    if (parent.parentId) {
      throw new ValidationError("Replies to replies are not allowed");
    }
  }

  return prisma.comment.create({
    data: {
      contentId: params.contentId,
      userId: params.userId,
      text: params.input.text,
      parentId: params.input.parentId ?? null,
    },
    select: commentSelect,
  });
}

export function buildCommentTree(rows: CommentRow[]): CommentTreeNode[] {
  const children = new Map<string, CommentTreeNode["replies"]>();
  for (const r of rows) {
    if (r.parentId) {
      const arr = children.get(r.parentId) ?? [];
      arr.push({
        id: r.id,
        text: r.text,
        createdAt: r.createdAt,
        user: r.user,
      });
      children.set(r.parentId, arr);
    }
  }
  return rows
    .filter((r) => !r.parentId)
    .map((r) => ({
      id: r.id,
      text: r.text,
      createdAt: r.createdAt,
      user: r.user,
      replies: children.get(r.id) ?? [],
    }));
}

export type { CommentTreeNode };
export { commentWithParentSelect };
