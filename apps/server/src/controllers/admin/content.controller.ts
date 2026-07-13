import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import {
  createContentSchema,
  listContentsQuerySchema,
  moveContentSchema,
  reorderContentsSchema,
  updateContentSchema,
  type CreateContentInput,
  type MoveContentInput,
  type ReorderContentsInput,
  type UpdateContentInput,
} from "@lms/types";
import { ensureCdnObject, keyFromUrl } from "@lms/object";
import * as contentService from "../../services/admin/content.service.js";
import {
  enqueueVideoJob,
  getVideoProcessingStatus,
} from "../../services/admin/video-processing.service.js";
import { logger } from "../../lib/logger.js";

// ──────────────────────────────────────────
// Global content routes
// ──────────────────────────────────────────

export const list: RequestHandler[] = [
  validate(listContentsQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, type, sectionId, search } = req.query as unknown as {
      page?: number;
      limit?: number;
      type?: string;
      sectionId?: string;
      search?: string;
    };
    const result = await contentService.listContent({
      page,
      limit,
      type,
      sectionId,
      search,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.getContentById(req.params.id as string);
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: item });
  },
);

export const update: RequestHandler[] = [
  validate(updateContentSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const existing = await contentService.getContentById(id);
    if (!existing) throw new NotFoundError("Content not found");
    const item = await contentService.updateContent(
      id,
      req.body as UpdateContentInput,
      existing.type,
    );
    res.status(200).json({ success: true, data: item });
  }),
];

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.deleteContent(req.params.id as string);
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: null });
  },
);

export const publish: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const item = await contentService.publishContent(id);
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: item });
  },
);

// ──────────────────────────────────────────
// Section-scoped content routes
// ──────────────────────────────────────────

export const listBySection: RequestHandler[] = [
  validate(listContentsQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const sectionId = req.params.sectionId as string;
    const { page, limit, type } = req.query as unknown as {
      page?: number;
      limit?: number;
      type?: string;
    };
    const result = await contentService.listContentBySection(sectionId, {
      page,
      limit,
      type,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const createForSection: RequestHandler[] = [
  validate(createContentSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const sectionId = req.params.sectionId as string;
    const body = req.body as CreateContentInput;
    const item = await contentService.createContent(sectionId, body);
    if (!item) {
      throw new NotFoundError("Content was created but could not be re-read");
    }

    // Enqueue the Modal pipeline when the new content is a Video with a
    // source URL. We derive the R2 object key from the public URL so the
    // worker can hand it to Modal without re-deriving. If enqueue fails
    // the content row is still created — the admin can re-trigger by
    // re-uploading or by a future retry endpoint.
    if (item.type === "Video" && item.video?.source) {
      const sourceKey = keyFromUrl(item.video.source);
      if (sourceKey) {
        try {
          await enqueueVideoJob({
            contentId: item.id,
            sourceUrl: item.video.source,
            sourceKey,
            outputFormat: "hls",
            resolution: "1080p",
            userId: req.userId ?? "system",
          });
        } catch (err) {
          logger.error(
            { err, contentId: item.id },
            "[createForSection] failed to enqueue video job",
          );
        }
      } else {
        logger.warn(
          { contentId: item.id, source: item.video.source },
          "[createForSection] could not derive R2 key from video source",
        );
      }
    }

    res.status(201).json({ success: true, data: item });
  }),
];

export const processing: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const status = await getVideoProcessingStatus(id);
    res.status(200).json({ success: true, data: status });
  },
);

export const reorder: RequestHandler[] = [
  validate(reorderContentsSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const sectionId = req.params.sectionId as string;
    const { orderedIds } = req.body as ReorderContentsInput;
    const items = await contentService.reorderContents(sectionId, orderedIds);
    res.status(200).json({ success: true, data: items });
  }),
];

export const move: RequestHandler[] = [
  validate(moveContentSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const { direction } = req.body as MoveContentInput;
    const items = await contentService.moveContent(id, direction);
    res.status(200).json({ success: true, data: items });
  }),
];

export const getMarkdown: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const item = await contentService.getContentById(id);
    if (!item) throw new NotFoundError("Content not found");
    if (item.type !== "Text" || !item.textUrl) {
      res
        .status(400)
        .type("text/plain")
        .send("Content is not text or has no markdown file");
      return;
    }

    const key = keyFromUrl(item.textUrl);
    if (!key) {
      res.status(400).type("text/plain").send("Invalid textUrl");
      return;
    }

    let publicUrl = item.textUrl;
    try {
      const ensured = await ensureCdnObject(key);
      publicUrl = ensured.publicUrl;
    } catch (err) {
      console.warn(
        `[content.getMarkdown] ensureCdnObject failed for ${key}:`,
        err,
      );
    }

    const upstream = await fetch(publicUrl);
    if (!upstream.ok) {
      res
        .status(upstream.status)
        .type("text/plain")
        .send(`Failed to fetch markdown: HTTP ${upstream.status}`);
      return;
    }
    const text = await upstream.text();
    res.status(200).type("text/markdown; charset=utf-8").send(text);
  },
);

export const getQuizJson: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const item = await contentService.getContentById(id);
    if (!item) throw new NotFoundError("Content not found");
    if (item.type !== "Quiz" || !item.quizUrl) {
      res
        .status(400)
        .type("text/plain")
        .send("Content is not a quiz or has no quiz JSON file");
      return;
    }

    const key = keyFromUrl(item.quizUrl);
    if (!key) {
      res.status(400).type("text/plain").send("Invalid quizUrl");
      return;
    }

    let publicUrl = item.quizUrl;
    try {
      const ensured = await ensureCdnObject(key);
      publicUrl = ensured.publicUrl;
    } catch (err) {
      console.warn(
        `[content.getQuizJson] ensureCdnObject failed for ${key}:`,
        err,
      );
    }

    const upstream = await fetch(publicUrl);
    if (!upstream.ok) {
      res
        .status(upstream.status)
        .type("text/plain")
        .send(`Failed to fetch quiz JSON: HTTP ${upstream.status}`);
      return;
    }
    const text = await upstream.text();
    res.status(200).type("application/json; charset=utf-8").send(text);
  },
);

export const getCapstoneConfig: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const item = await contentService.getContentById(id);
    if (!item) throw new NotFoundError("Content not found");
    if (item.type !== "Capstone" || !item.capstone?.configUrl) {
      res
        .status(400)
        .type("text/plain")
        .send("Content is not a capstone or has no config file");
      return;
    }

    const key = keyFromUrl(item.capstone.configUrl);
    if (!key) {
      res.status(400).type("text/plain").send("Invalid configUrl");
      return;
    }

    let publicUrl = item.capstone.configUrl;
    try {
      const ensured = await ensureCdnObject(key);
      publicUrl = ensured.publicUrl;
    } catch (err) {
      console.warn(
        `[content.getCapstoneConfig] ensureCdnObject failed for ${key}:`,
        err,
      );
    }

    const upstream = await fetch(publicUrl);
    if (!upstream.ok) {
      res
        .status(upstream.status)
        .type("text/plain")
        .send(`Failed to fetch capstone config: HTTP ${upstream.status}`);
      return;
    }
    const text = await upstream.text();
    res.status(200).type("text/markdown; charset=utf-8").send(text);
  },
);

export const getDescriptionMarkdown: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const item = await contentService.getContentById(id);
    if (!item) throw new NotFoundError("Content not found");
    if (item.type === "Video") {
      res
        .status(400)
        .type("text/plain")
        .send("Video content does not have a description markdown file");
      return;
    }
    if (!item.markdownUrl) {
      res
        .status(400)
        .type("text/plain")
        .send("Content has no description markdown file");
      return;
    }

    const key = keyFromUrl(item.markdownUrl);
    if (!key) {
      res.status(400).type("text/plain").send("Invalid markdownUrl");
      return;
    }

    let publicUrl = item.markdownUrl;
    try {
      const ensured = await ensureCdnObject(key);
      publicUrl = ensured.publicUrl;
    } catch (err) {
      console.warn(
        `[content.getDescriptionMarkdown] ensureCdnObject failed for ${key}:`,
        err,
      );
    }

    const upstream = await fetch(publicUrl);
    if (!upstream.ok) {
      res
        .status(upstream.status)
        .type("text/plain")
        .send(`Failed to fetch description markdown: HTTP ${upstream.status}`);
      return;
    }
    const text = await upstream.text();
    res.status(200).type("text/markdown; charset=utf-8").send(text);
  },
);
