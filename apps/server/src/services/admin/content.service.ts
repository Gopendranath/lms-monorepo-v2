import { prisma } from "@lms/db";

const contentInclude = {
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
  timelines: true,
  heatmap: true,
  supplements: true,
  others: true,
  scores: true,
  notes: true,
  progress: true,
} as const;

export async function listContent(params: {
  page?: number;
  limit?: number;
  type?: string;
  sectionId?: string;
  search?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 10;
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

export async function getContentById(id: string) {
  const content = await prisma.content.findUnique({
    where: { id },
    include: {
      ...contentInclude,
      comments: {
        include: { user: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  return content;
}

type VideoInput = {
  source?: string;
  playlist?: string;
  thumbnail?: string;
  size?: number;
  materials?: {
    filename?: string;
    size?: string;
    filetype?: string;
    url: string;
  }[];
  subtitles?: { language: string; url: string }[];
  transcriptions?: { language: string; url: string }[];
};

type CapstoneInput = {
  configUrl?: string;
  attachments?: {
    filename?: string;
    size?: string;
    filetype?: string;
    url: string;
  }[];
};

type FileInput = {
  filename?: string;
  size?: string;
  filetype?: string;
  url: string;
};

export type ContentCreateData = {
  title: string;
  type: string;
  sectionId: string;
  description?: string;
  order?: number;
  textUrl?: string;
  quizUrl?: string;
  attempts?: number;
  video?: VideoInput;
  capstone?: CapstoneInput;
  timelines?: { title: string; start: string; end: string }[];
  heatmap?: { time: number; value: number }[];
  supplements?: FileInput[];
  others?: FileInput[];
};

export async function createContent(data: ContentCreateData) {
  const maxOrder = await prisma.content.aggregate({
    where: { sectionId: data.sectionId },
    _max: { order: true },
  });

  const content = await prisma.content.create({
    data: {
      title: data.title,
      type: data.type,
      sectionId: data.sectionId,
      description: data.description,
      order: data.order ?? (maxOrder._max.order ?? 0) + 1,
      textUrl: data.type === "Text" ? data.textUrl : undefined,
      quizUrl: data.type === "Quiz" ? data.quizUrl : undefined,
      attempts: data.type === "Quiz" ? data.attempts : undefined,
    },
  });

  if (data.type === "Video" && data.video) {
    await prisma.videoContent.create({
      data: {
        contentId: content.id,
        source: data.video.source,
        playlist: data.video.playlist,
        thumbnail: data.video.thumbnail,
        size: data.video.size,
        materials: data.video.materials
          ? { create: data.video.materials }
          : undefined,
        subtitles: data.video.subtitles
          ? { create: data.video.subtitles }
          : undefined,
        transcriptions: data.video.transcriptions
          ? { create: data.video.transcriptions }
          : undefined,
      },
    });
  }

  if (data.type === "Capstone" && data.capstone) {
    await prisma.capstoneContent.create({
      data: {
        contentId: content.id,
        configUrl: data.capstone.configUrl,
        attachments: data.capstone.attachments
          ? { create: data.capstone.attachments }
          : undefined,
      },
    });
  }

  if (data.timelines?.length) {
    await prisma.timeline.createMany({
      data: data.timelines.map((t) => ({ ...t, contentId: content.id })),
    });
  }

  if (data.heatmap?.length) {
    await prisma.heatmapEntry.createMany({
      data: data.heatmap.map((h) => ({ ...h, contentId: content.id })),
    });
  }

  if (data.supplements?.length) {
    await prisma.supplement.createMany({
      data: data.supplements.map((s) => ({ ...s, contentId: content.id })),
    });
  }

  if (data.others?.length) {
    await prisma.otherFile.createMany({
      data: data.others.map((o) => ({ ...o, contentId: content.id })),
    });
  }

  return prisma.content.findUnique({
    where: { id: content.id },
    include: contentInclude,
  });
}

export async function updateContent(
  id: string,
  data: Partial<ContentCreateData>,
) {
  try {
    await prisma.content.update({
      where: { id },
      data: {
        title: data.title,
        type: data.type,
        description: data.description,
        order: data.order,
        textUrl: data.textUrl,
        quizUrl: data.quizUrl,
        attempts: data.attempts,
      },
    });

    if (data.type === "Video" && data.video) {
      const { materials, subtitles, transcriptions, ...videoFields } =
        data.video;
      await prisma.videoContent.upsert({
        where: { contentId: id },
        create: {
          contentId: id,
          ...videoFields,
          materials: materials ? { create: materials } : undefined,
          subtitles: subtitles ? { create: subtitles } : undefined,
          transcriptions: transcriptions
            ? { create: transcriptions }
            : undefined,
        },
        update: {
          ...videoFields,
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

    if (data.type === "Capstone" && data.capstone) {
      const { attachments, ...capstoneFields } = data.capstone;
      await prisma.capstoneContent.upsert({
        where: { contentId: id },
        create: {
          contentId: id,
          ...capstoneFields,
          attachments: attachments ? { create: attachments } : undefined,
        },
        update: {
          ...capstoneFields,
          attachments: attachments
            ? { deleteMany: {}, create: attachments }
            : undefined,
        },
      });
    }

    if (data.timelines) {
      await prisma.timeline.deleteMany({ where: { contentId: id } });
      if (data.timelines.length) {
        await prisma.timeline.createMany({
          data: data.timelines.map((t) => ({ ...t, contentId: id })),
        });
      }
    }

    if (data.heatmap) {
      await prisma.heatmapEntry.deleteMany({ where: { contentId: id } });
      if (data.heatmap.length) {
        await prisma.heatmapEntry.createMany({
          data: data.heatmap.map((h) => ({ ...h, contentId: id })),
        });
      }
    }

    if (data.supplements) {
      await prisma.supplement.deleteMany({ where: { contentId: id } });
      if (data.supplements.length) {
        await prisma.supplement.createMany({
          data: data.supplements.map((s) => ({ ...s, contentId: id })),
        });
      }
    }

    if (data.others) {
      await prisma.otherFile.deleteMany({ where: { contentId: id } });
      if (data.others.length) {
        await prisma.otherFile.createMany({
          data: data.others.map((o) => ({ ...o, contentId: id })),
        });
      }
    }

    return prisma.content.findUnique({
      where: { id },
      include: contentInclude,
    });
  } catch {
    return null;
  }
}

export async function deleteContent(id: string) {
  try {
    const content = await prisma.content.delete({
      where: { id },
      include: contentInclude,
    });
    return content;
  } catch {
    return null;
  }
}
