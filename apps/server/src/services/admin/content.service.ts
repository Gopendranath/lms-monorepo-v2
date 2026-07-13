import { prisma } from "@lms/db";
import type {
  CreateContentInput,
  MoveContentInput,
  UpdateContentInput,
} from "@lms/types";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import {
  collectContentKeys,
  collectContentPrefixes,
  purgeR2Keys,
  purgeR2Prefixes,
} from "./r2-cleanup.js";

/**
 * Renumber an entire section's content atomically using a 2-phase write so
 * the unique (sectionId, order) constraint is never violated mid-transaction.
 *
 * Phase 1: shift every row to a temporary negative order (one per row, no two
 * share a value). Phase 2: set each row's final order from the caller-supplied
 * orderedIds list (index 0..N-1).
 *
 * The whole sequence runs inside a single `prisma.$transaction` so a crash or
 * constraint failure rolls back every change.
 */
async function renumberContentsInTransaction(
  sectionId: string,
  orderedIds: string[],
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
) {
  const uniqueIds = Array.from(new Set(orderedIds));
  if (uniqueIds.length !== orderedIds.length) {
    throw new ConflictError("orderedIds must be unique");
  }

  const siblings = await tx.content.findMany({
    where: { sectionId },
    select: { id: true },
  });
  const siblingIds = new Set(siblings.map((s) => s.id));
  const requested = new Set(orderedIds);
  if (
    siblingIds.size !== orderedIds.length ||
    [...siblingIds].some((id) => !requested.has(id))
  ) {
    throw new ConflictError(
      "orderedIds must contain every content in the section exactly once",
    );
  }

  // Phase 1: temporary negative offsets
  for (let i = 0; i < orderedIds.length; i++) {
    await tx.content.update({
      where: { id: orderedIds[i] },
      data: { order: -(i + 1) },
    });
  }
  // Phase 2: final positions
  for (let i = 0; i < orderedIds.length; i++) {
    await tx.content.update({
      where: { id: orderedIds[i] },
      data: { order: i },
    });
  }
}

export const contentInclude = {
  section: { select: { id: true, title: true, courseId: true } },
  video: {
    include: {
      materials: true,
      subtitles: true,
      transcriptions: true,
    },
  },
  capstone: {
    include: { attachments: true },
  },
  timelines: { orderBy: { start: "asc" as const } },
  heatmap: { orderBy: { time: "asc" as const } },
  supplements: true,
  others: true,
  _count: {
    select: { comments: true, scores: true, notes: true, progress: true },
  },
} as const;

export async function listContent(params: {
  page?: number;
  limit?: number;
  type?: string;
  sectionId?: string;
  search?: string;
}) {
  const page = params.page ?? 1;
  const limit = params.limit ?? 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.type) where.type = params.type;
  if (params.sectionId) where.sectionId = params.sectionId;
  if (params.search) {
    where.OR = [{ title: { contains: params.search, mode: "insensitive" } }];
  }

  const [content, total] = await Promise.all([
    prisma.content.findMany({
      where,
      skip,
      take: limit,
      include: contentInclude,
      orderBy: { order: "asc" },
    }),
    prisma.content.count({ where }),
  ]);

  return { content, total, page, limit };
}

export async function listContentBySection(
  sectionId: string,
  params: { page?: number; limit?: number; type?: string } = {},
) {
  return listContent({ ...params, sectionId });
}

export async function getContentById(id: string) {
  const content = await prisma.content.findUnique({
    where: { id },
    include: {
      ...contentInclude,
      comments: {
        include: { user: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "desc" as const },
      },
    },
  });
  return content;
}

async function ensureSectionExists(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true },
  });
  if (!section) throw new NotFoundError("Section not found");
  return section;
}

async function nextOrderInTx(
  sectionId: string,
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
) {
  const max = await tx.content.aggregate({
    where: { sectionId },
    _max: { order: true },
  });
  return (max._max.order ?? -1) + 1;
}

export async function createContent(
  sectionId: string,
  data: CreateContentInput,
) {
  await ensureSectionExists(sectionId);

  const created = await prisma.$transaction(async (tx) => {
    let order: number;
    if (typeof data.order === "number") {
      const existing = await tx.content.findFirst({
        where: { sectionId, order: data.order },
        select: { id: true },
      });
      if (existing) {
        // Shift the colliding row (and everything after it) up by 1 using a
        // 2-phase write so the unique constraint is honored throughout.
        const toShift = await tx.content.findMany({
          where: { sectionId, order: { gte: data.order } },
          select: { id: true, order: true },
          orderBy: { order: "asc" },
        });
        for (let i = 0; i < toShift.length; i++) {
          const row = toShift[i]!;
          await tx.content.update({
            where: { id: row.id },
            data: { order: -(row.order + 1) },
          });
        }
        for (let i = 0; i < toShift.length; i++) {
          const row = toShift[i]!;
          await tx.content.update({
            where: { id: row.id },
            data: { order: row.order + 1 },
          });
        }
      }
      order = data.order;
    } else {
      order = await nextOrderInTx(sectionId, tx);
    }

    return tx.content.create({
      data: {
        sectionId,
        title: data.title,
        type: data.type,
        description: data.description ?? null,
        order,
        textUrl: data.type === "Text" ? data.textUrl : null,
        quizUrl: data.type === "Quiz" ? data.quizUrl : null,
        attempts: data.type === "Quiz" ? (data.attempts ?? null) : null,
        markdownUrl: data.type === "Video" ? null : (data.markdownUrl ?? null),
      },
    });
  });

  await attachTypeSpecific(created.id, data);

  return prisma.content.findUnique({
    where: { id: created.id },
    include: contentInclude,
  });
}

async function attachTypeSpecific(contentId: string, data: CreateContentInput) {
  if (data.type === "Video" && data.video) {
    await prisma.videoContent.create({
      data: {
        contentId,
        source: data.video.source ?? null,
        playlist: data.video.playlist ?? null,
        thumbnail: data.video.thumbnail ?? null,
        thumbnailSize: data.video.thumbnailSize ?? null,
        size: data.video.size ?? null,
        sprite: data.video.sprite ?? null,
        spriteVtt: data.video.spriteVtt ?? null,
        materials: data.video.materials?.length
          ? { create: data.video.materials }
          : undefined,
        subtitles: data.video.subtitles?.length
          ? { create: data.video.subtitles }
          : undefined,
        transcriptions: data.video.transcriptions?.length
          ? { create: data.video.transcriptions }
          : undefined,
      },
    });

    if (data.timelines?.length) {
      await prisma.timeline.createMany({
        data: data.timelines.map((t) => ({ ...t, contentId })),
      });
    }
    if (data.heatmap?.length) {
      await prisma.heatmapEntry.createMany({
        data: data.heatmap.map((h) => ({ ...h, contentId })),
      });
    }

    // Video transcoding/encryption is handled by a separate service.
    // The uploaded source URL is stored as-is on VideoContent.source.
    return;
  }

  if (data.type === "Capstone" && data.capstone) {
    await prisma.capstoneContent.create({
      data: {
        contentId,
        configUrl: data.capstone.configUrl ?? null,
        attachments: data.capstone.attachments?.length
          ? { create: data.capstone.attachments }
          : undefined,
      },
    });
    return;
  }

  if (data.type === "Supplementary" && data.supplements?.length) {
    await prisma.supplement.createMany({
      data: data.supplements.map((s) => ({ ...s, contentId })),
    });
    return;
  }

  if (data.type === "Other" && data.others?.length) {
    await prisma.otherFile.createMany({
      data: data.others.map((o) => ({ ...o, contentId })),
    });
  }
}

export async function updateContent(
  id: string,
  data: UpdateContentInput,
  type: string,
) {
  const existing = await prisma.content.findUnique({
    where: { id },
    include: contentInclude,
  });
  if (!existing) {
    return null;
  }

  if (typeof data.order === "number" && data.order !== existing.order) {
    await prisma.$transaction(async (tx) => {
      const collision = await tx.content.findFirst({
        where: {
          sectionId: existing.sectionId,
          order: data.order,
          id: { not: id },
        },
        select: { id: true },
      });

      if (collision) {
        // Swap this row with the one at the target. 2-phase write with
        // distinct negative temps so the unique (sectionId, order) constraint
        // holds throughout the transaction. Works for both up and down moves.
        await tx.content.update({
          where: { id: collision.id },
          data: { order: -1 },
        });
        await tx.content.update({
          where: { id },
          data: { order: -2 },
        });
        await tx.content.update({
          where: { id },
          data: { order: data.order },
        });
        await tx.content.update({
          where: { id: collision.id },
          data: { order: existing.order },
        });
      } else {
        // Empty target slot. 2-phase to avoid a transient violation if
        // another row briefly held `data.order` between read and write.
        await tx.content.update({
          where: { id },
          data: { order: -1 },
        });
        await tx.content.update({
          where: { id },
          data: { order: data.order },
        });
      }
    });
  }

  await prisma.content.update({
    where: { id },
    data: {
      title: data.title,
      description: data.description,
      textUrl: type === "Text" ? (data.textUrl ?? null) : undefined,
      quizUrl: type === "Quiz" ? (data.quizUrl ?? null) : undefined,
      attempts: type === "Quiz" ? (data.attempts ?? null) : undefined,
      markdownUrl:
        type === "Video"
          ? undefined
          : data.markdownUrl === undefined
            ? undefined
            : data.markdownUrl,
    },
  });

  if (type === "Video" && data.video) {
    const { materials, subtitles, transcriptions, ...videoFields } = data.video;
    await prisma.videoContent.upsert({
      where: { contentId: id },
      create: {
        contentId: id,
        source: videoFields.source ?? null,
        playlist: videoFields.playlist ?? null,
        thumbnail: videoFields.thumbnail ?? null,
        thumbnailSize: videoFields.thumbnailSize ?? null,
        size: videoFields.size ?? null,
        sprite: videoFields.sprite ?? null,
        spriteVtt: videoFields.spriteVtt ?? null,
        materials: materials?.length ? { create: materials } : undefined,
        subtitles: subtitles?.length ? { create: subtitles } : undefined,
        transcriptions: transcriptions?.length
          ? { create: transcriptions }
          : undefined,
      },
      update: {
        source: videoFields.source ?? null,
        playlist: videoFields.playlist ?? null,
        thumbnail: videoFields.thumbnail ?? null,
        thumbnailSize: videoFields.thumbnailSize ?? null,
        size: videoFields.size ?? null,
        sprite: videoFields.sprite ?? null,
        spriteVtt: videoFields.spriteVtt ?? null,
        materials: materials
          ? { deleteMany: {}, create: materials }
          : undefined,
        subtitles: subtitles
          ? { deleteMany: {}, create: subtitles }
          : undefined,
        transcriptions: transcriptions
          ? { deleteMany: {}, create: transcriptions }
          : undefined,
      },
    });
  }

  if (type === "Capstone" && data.capstone) {
    const { attachments, ...capstoneFields } = data.capstone;
    await prisma.capstoneContent.upsert({
      where: { contentId: id },
      create: {
        contentId: id,
        configUrl: capstoneFields.configUrl ?? null,
        attachments: attachments?.length ? { create: attachments } : undefined,
      },
      update: {
        configUrl: capstoneFields.configUrl ?? null,
        attachments: attachments
          ? { deleteMany: {}, create: attachments }
          : undefined,
      },
    });
  }

  if (type === "Video" && data.timelines) {
    await prisma.timeline.deleteMany({ where: { contentId: id } });
    if (data.timelines.length) {
      await prisma.timeline.createMany({
        data: data.timelines.map((t) => ({ ...t, contentId: id })),
      });
    }
  }

  if (type === "Video" && data.heatmap) {
    await prisma.heatmapEntry.deleteMany({ where: { contentId: id } });
    if (data.heatmap.length) {
      await prisma.heatmapEntry.createMany({
        data: data.heatmap.map((h) => ({ ...h, contentId: id })),
      });
    }
  }

  if (type === "Supplementary" && data.supplements) {
    await prisma.supplement.deleteMany({ where: { contentId: id } });
    if (data.supplements.length) {
      await prisma.supplement.createMany({
        data: data.supplements.map((s) => ({ ...s, contentId: id })),
      });
    }
  }

  if (type === "Other" && data.others) {
    await prisma.otherFile.deleteMany({ where: { contentId: id } });
    if (data.others.length) {
      await prisma.otherFile.createMany({
        data: data.others.map((o) => ({ ...o, contentId: id })),
      });
    }
  }

  const updated = await prisma.content.findUnique({
    where: { id },
    include: contentInclude,
  });
  if (updated) {
    const oldKeys = new Set(collectContentKeys(existing));
    const newKeys = new Set(collectContentKeys(updated));
    const orphans = [...oldKeys].filter((k) => !newKeys.has(k));
    if (orphans.length > 0) {
      logger.info(
        { contentId: id, orphanCount: orphans.length },
        "[updateContent] purging orphaned R2 objects",
      );
      await purgeR2Keys(orphans, `content:${id}:orphan`);
    }
  }
  return updated;
}

export async function deleteContent(id: string) {
  try {
    const content = await prisma.content.findUnique({
      where: { id },
      include: contentInclude,
    });
    if (!content) return null;

    const keys = collectContentKeys(content);
    if (keys.length > 0) {
      logger.info(
        { contentId: id, type: content.type, keysCount: keys.length },
        "[deleteContent] purging R2 objects",
      );
    }
    await purgeR2Keys(keys, `content:${id}`);

    const prefixes = collectContentPrefixes(content);
    if (prefixes.length > 0) {
      logger.info(
        { contentId: id, type: content.type, prefixCount: prefixes.length },
        "[deleteContent] purging R2 prefixes",
      );
    }
    await purgeR2Prefixes(prefixes, `content:${id}`);

    await prisma.content.delete({ where: { id } });
    return content;
  } catch {
    return null;
  }
}

export async function publishContent(id: string) {
  return prisma.content.update({
    where: { id },
    data: { updatedAt: new Date() },
    include: contentInclude,
  });
}

export async function reorderContents(sectionId: string, orderedIds: string[]) {
  await ensureSectionExists(sectionId);
  await prisma.$transaction(async (tx) => {
    await renumberContentsInTransaction(sectionId, orderedIds, tx);
  });
  return prisma.content.findMany({
    where: { sectionId },
    select: { id: true, order: true },
    orderBy: { order: "asc" },
  });
}

export async function moveContent(
  id: string,
  direction: MoveContentInput["direction"],
) {
  const current = await prisma.content.findUnique({
    where: { id },
    select: { id: true, sectionId: true, order: true },
  });
  if (!current) throw new NotFoundError("Content not found");

  const siblings = await prisma.content.findMany({
    where: { sectionId: current.sectionId },
    select: { id: true, order: true },
    orderBy: { order: "asc" },
  });
  if (siblings.length < 2) {
    return prisma.content.findMany({
      where: { sectionId: current.sectionId },
      select: { id: true, order: true },
      orderBy: { order: "asc" },
    });
  }

  const index = siblings.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new ConflictError("Content not found in its section");
  }

  let targetIndex: number;
  switch (direction) {
    case "up":
      targetIndex = Math.max(0, index - 1);
      break;
    case "down":
      targetIndex = Math.min(siblings.length - 1, index + 1);
      break;
    case "top":
      targetIndex = 0;
      break;
    case "bottom":
      targetIndex = siblings.length - 1;
      break;
  }

  if (targetIndex === index) {
    return siblings;
  }

  const next = [...siblings];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved!);
  const orderedIds = next.map((s) => s.id);

  await prisma.$transaction(async (tx) => {
    await renumberContentsInTransaction(current.sectionId, orderedIds, tx);
  });
  return prisma.content.findMany({
    where: { sectionId: current.sectionId },
    select: { id: true, order: true },
    orderBy: { order: "asc" },
  });
}
