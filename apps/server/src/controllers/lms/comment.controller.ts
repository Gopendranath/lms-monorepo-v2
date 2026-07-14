import type { Request, RequestHandler, Response } from "express";
import type { CommentCreateInput } from "@lms/types";
import { asyncHandler } from "../../lib/async-handler.js";
import { createComment } from "../../services/lms/comment.service.js";

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { contentId } = req.params as { contentId: string };
    const input = req.body as CommentCreateInput;
    const comment = await createComment({ userId, contentId, input });
    res.status(201).json({ success: true, data: { comment } });
  },
);
