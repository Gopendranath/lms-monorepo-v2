import { prisma } from "@lms/db";
import type { NoteCreateInput, NoteUpdateInput } from "@lms/types";
import { ForbiddenError, NotFoundError } from "../../lib/errors.js";

const noteSelect = {
  id: true,
  contentId: true,
  userId: true,
  text: true,
  timestampSec: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listMyNotes(params: {
  userId: string;
  contentId: string;
}) {
  const content = await prisma.content.findUnique({
    where: { id: params.contentId },
    select: { id: true, section: { select: { courseId: true } } },
  });
  if (!content) throw new NotFoundError("Content not found");

  const notes = await prisma.contentNote.findMany({
    where: { contentId: params.contentId, userId: params.userId },
    orderBy: [
      { timestampSec: { sort: "asc", nulls: "last" } },
      { createdAt: "asc" },
    ],
    select: noteSelect,
  });

  return notes;
}

export async function createNote(params: {
  userId: string;
  contentId: string;
  input: NoteCreateInput;
}) {
  const content = await prisma.content.findUnique({
    where: { id: params.contentId },
    select: { id: true },
  });
  if (!content) throw new NotFoundError("Content not found");

  return prisma.contentNote.create({
    data: {
      contentId: params.contentId,
      userId: params.userId,
      text: params.input.text,
      timestampSec: params.input.timestampSec ?? null,
    },
    select: noteSelect,
  });
}

export async function updateNote(params: {
  userId: string;
  noteId: string;
  input: NoteUpdateInput;
}) {
  const existing = await prisma.contentNote.findUnique({
    where: { id: params.noteId },
    select: { id: true, userId: true },
  });
  if (!existing) throw new NotFoundError("Note not found");
  if (existing.userId !== params.userId) {
    throw new ForbiddenError("You can only edit your own notes");
  }

  return prisma.contentNote.update({
    where: { id: params.noteId },
    data: {
      ...(params.input.text !== undefined ? { text: params.input.text } : {}),
      ...(params.input.timestampSec !== undefined
        ? { timestampSec: params.input.timestampSec }
        : {}),
    },
    select: noteSelect,
  });
}

export async function deleteNote(params: { userId: string; noteId: string }) {
  const existing = await prisma.contentNote.findUnique({
    where: { id: params.noteId },
    select: { id: true, userId: true },
  });
  if (!existing) throw new NotFoundError("Note not found");
  if (existing.userId !== params.userId) {
    throw new ForbiddenError("You can only delete your own notes");
  }

  await prisma.contentNote.delete({ where: { id: params.noteId } });
}
