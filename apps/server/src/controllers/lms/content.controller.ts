import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import { z, type Infer } from "@lms/types";
import { prisma } from "@lms/db";

const timelineEntrySchema = z.object({
  title: z.string().min(1).max(200),
  start: z
    .string()
    .regex(/^(\d{2}):(\d{2}):(\d{2})$/, "start must be HH:MM:SS"),
  end: z.string().regex(/^(\d{2}):(\d{2}):(\d{2})$/, "end must be HH:MM:SS"),
});
const updateTimelinesSchema = z.object({
  timelines: z.array(timelineEntrySchema).max(1000),
});
type UpdateTimelinesInput = Infer<typeof updateTimelinesSchema>;

export const updateTimelines: RequestHandler[] = [
  validate(updateTimelinesSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.contentId as string;
    const existing = await prisma.content.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundError("Content not found");
    const updated = await prisma.content.update({
      where: { id },
      data: {
        timelines: {
          deleteMany: {},
          create: (req.body as UpdateTimelinesInput).timelines.map((t) => ({
            title: t.title,
            start: t.start,
            end: t.end,
          })),
        },
      },
      select: { id: true },
    });
    res.status(200).json({ success: true, data: updated });
  }),
];
