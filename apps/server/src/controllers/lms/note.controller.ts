import type { Request, RequestHandler, Response } from "express";
import type { NoteCreateInput, NoteUpdateInput } from "@lms/types";
import { asyncHandler } from "../../lib/async-handler.js";
import {
  createNote,
  deleteNote,
  listMyNotes,
  updateNote,
} from "../../services/lms/note.service.js";

export const list: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { contentId } = req.params as { contentId: string };
    const notes = await listMyNotes({ userId, contentId });
    res.status(200).json({ success: true, data: { notes } });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { contentId } = req.params as { contentId: string };
    const input = req.body as NoteCreateInput;
    const note = await createNote({ userId, contentId, input });
    res.status(201).json({ success: true, data: { note } });
  },
);

export const update: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { noteId } = req.params as { noteId: string };
    const input = req.body as NoteUpdateInput;
    const note = await updateNote({ userId, noteId, input });
    res.status(200).json({ success: true, data: { note } });
  },
);

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { noteId } = req.params as { noteId: string };
    await deleteNote({ userId, noteId });
    res.status(204).send();
  },
);
