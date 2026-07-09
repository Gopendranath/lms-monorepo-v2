import { prisma } from "@lms/db";
import type { CreateContentInput, UpdateContentInput } from "@lms/types";
import { NotFoundError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { collectContentKeys, purgeR2Keys } from "./r2-cleanup.js";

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

async function nextOrder(sectionId: string) {
  const max = await prisma.content.aggregate({
    where: { sectionId },
    _max: { order: true },
  });
  return (max._max.order ?? 0) + 1;
}

export async function createContent(
  sectionId: string,
  data: CreateContentInput,
) {
  await ensureSectionExists(sectionId);

  const order = data.order ?? (await nextOrder(sectionId));

  const created = await prisma.content.create({
    data: {
      sectionId,
      title: data.title,
      type: data.type,
      description: data.description ?? null,
      order,
      textUrl: data.type === "Text" ? data.textUrl : null,
      quizUrl: data.type === "Quiz" ? data.quizUrl : null,
      attempts: data.type === "Quiz" ? (data.attempts ?? null) : null,
    },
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

  await prisma.content.update({
    where: { id },
    data: {
      title: data.title,
      description: data.description,
      order: data.order,
      textUrl: type === "Text" ? (data.textUrl ?? null) : undefined,
      quizUrl: type === "Quiz" ? (data.quizUrl ?? null) : undefined,
      attempts: type === "Quiz" ? (data.attempts ?? null) : undefined,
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
