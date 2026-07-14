import { prisma } from "@lms/db";
import { ForbiddenError, NotFoundError } from "../../lib/errors.js";
import {
  buildCommentTree,
  commentWithParentSelect,
} from "./comment.service.js";

const publicCourseListSelect = {
  id: true,
  title: true,
  description: true,
  coverImage: true,
  thumbnail: true,
  price: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, image: true } },
  _count: { select: { sections: true, enrollments: true } },
} as const;

const publicContentListSelect = {
  id: true,
  title: true,
  type: true,
  order: true,
} as const;

const publicSectionSelect = {
  id: true,
  title: true,
  description: true,
  order: true,
  isPublic: true,
  contents: {
    orderBy: { order: "asc" as const },
    select: publicContentListSelect,
  },
} as const;

const publicCourseDetailSelect = {
  id: true,
  title: true,
  description: true,
  coverImage: true,
  thumbnail: true,
  price: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, image: true } },
  _count: { select: { sections: true, enrollments: true } },
  sections: {
    orderBy: { order: "asc" as const },
    select: publicSectionSelect,
  },
} as const;

export async function listPublishedCourses(params: {
  page?: number;
  limit?: number;
  search?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 12;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {
    published: true,
    archived: false,
  };
  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: "insensitive" } },
      { description: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [courses, total] = await Promise.all([
    prisma.course.findMany({
      where,
      skip,
      take: limit,
      select: publicCourseListSelect,
      orderBy: { createdAt: "desc" },
    }),
    prisma.course.count({ where }),
  ]);

  return { courses, total, page, limit };
}

export async function getPublishedCoursePreview(id: string) {
  const course = await prisma.course.findFirst({
    where: { id, published: true, archived: false },
    select: publicCourseDetailSelect,
  });
  return course;
}

const ACTIVE_ENROLLMENT_STATUSES = new Set(["active", "completed"]);

/**
 * Returns the course, its sections + contents, and the requesting user's
 * per-content completion, section-wise progress, and total progress.
 *
 * The user must have an active enrollment (status `active` or `completed`).
 * Throws 404 if the course isn't published/archived. Throws 403 if the
 * user isn't enrolled (or their enrollment isn't active yet).
 */
export async function getCourseView(params: {
  userId: string;
  courseId: string;
}) {
  const course = await prisma.course.findFirst({
    where: { id: params.courseId, published: true, archived: false },
    select: {
      id: true,
      title: true,
      description: true,
      coverImage: true,
      thumbnail: true,
      author: { select: { id: true, name: true, image: true } },
      sections: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          order: true,
          contents: {
            orderBy: { order: "asc" },
            select: { id: true, title: true, type: true, order: true },
          },
        },
      },
    },
  });
  if (!course) throw new NotFoundError("Course not found");

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    select: { id: true, status: true, progress: true },
  });
  if (!enrollment || !ACTIVE_ENROLLMENT_STATUSES.has(enrollment.status)) {
    throw new ForbiddenError("You must be enrolled to view this course");
  }

  const allContentIds = course.sections.flatMap((s) =>
    s.contents.map((c) => c.id),
  );

  const progressRecords =
    allContentIds.length === 0
      ? []
      : await prisma.contentProgress.findMany({
          where: {
            userId: params.userId,
            contentId: { in: allContentIds },
          },
          select: { contentId: true, completed: true },
        });
  const completedSet = new Set(
    progressRecords.filter((p) => p.completed).map((p) => p.contentId),
  );

  const sectionsWithProgress = course.sections.map((section) => {
    const total = section.contents.length;
    const completed = section.contents.filter((c) =>
      completedSet.has(c.id),
    ).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return {
      ...section,
      // Enrolled users have access to every section, regardless of the
      // public-preview ``isPublic`` flag.
      isPublic: true,
      progress: { completed, total, percent },
      contents: section.contents.map((c) => ({
        ...c,
        completed: completedSet.has(c.id),
      })),
    };
  });

  const overallTotal = sectionsWithProgress.reduce(
    (sum, s) => sum + s.progress.total,
    0,
  );
  const overallCompleted = sectionsWithProgress.reduce(
    (sum, s) => sum + s.progress.completed,
    0,
  );
  const overallPercent =
    overallTotal === 0
      ? Math.round(enrollment.progress)
      : Math.round((overallCompleted / overallTotal) * 100);

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    coverImage: course.coverImage,
    thumbnail: course.thumbnail,
    author: course.author,
    enrollment: {
      status: enrollment.status,
      progress: enrollment.progress,
    },
    progress: {
      completed: overallCompleted,
      total: overallTotal,
      percent: overallPercent,
    },
    sections: sectionsWithProgress,
  };
}

const ACTIVE_ENROLLMENT_STATUSES_FOR_CONTENT = new Set(["active", "completed"]);

/**
 * Returns a single content (with all type-specific data) plus the
 * sidebar's section list, the requesting user's progress for that
 * content, and the content's comments. Requires an active enrollment.
 */
export async function getContentView(params: {
  userId: string;
  courseId: string;
  contentId: string;
}) {
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    select: { id: true, status: true },
  });
  if (
    !enrollment ||
    !ACTIVE_ENROLLMENT_STATUSES_FOR_CONTENT.has(enrollment.status)
  ) {
    throw new ForbiddenError("You must be enrolled to view this content");
  }

  const content = await prisma.content.findFirst({
    where: {
      id: params.contentId,
      section: { courseId: params.courseId },
    },
    select: {
      id: true,
      sectionId: true,
      title: true,
      description: true,
      type: true,
      order: true,
      textUrl: true,
      markdownUrl: true,
      quizUrl: true,
      attempts: true,
      createdAt: true,
      section: {
        select: { id: true, title: true, courseId: true },
      },
      timelines: {
        orderBy: { id: "asc" },
        select: { id: true, title: true, start: true, end: true },
      },
      video: {
        select: {
          source: true,
          playlist: true,
          thumbnail: true,
          size: true,
          sprite: true,
          spriteVtt: true,
          materials: {
            select: {
              id: true,
              filename: true,
              size: true,
              filetype: true,
              url: true,
            },
          },
          subtitles: {
            select: { language: true, url: true },
          },
          transcriptions: {
            select: { language: true, url: true },
          },
        },
      },
      capstone: {
        select: {
          configUrl: true,
          attachments: {
            orderBy: { id: "asc" },
            select: {
              id: true,
              filename: true,
              size: true,
              filetype: true,
              url: true,
            },
          },
        },
      },
      supplements: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          filename: true,
          size: true,
          filetype: true,
          url: true,
        },
      },
      others: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          filename: true,
          size: true,
          filetype: true,
          url: true,
        },
      },
      scores: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          score: true,
          createdAt: true,
        },
      },
    },
  });
  if (!content || content.section.courseId !== params.courseId) {
    throw new NotFoundError("Content not found");
  }

  const course = await prisma.course.findFirst({
    where: { id: params.courseId, published: true, archived: false },
    select: { id: true, title: true },
  });
  if (!course) throw new NotFoundError("Course not found");

  const sidebarSections = await prisma.section.findMany({
    where: { courseId: params.courseId },
    orderBy: { order: "asc" },
    select: {
      id: true,
      title: true,
      order: true,
      contents: {
        orderBy: { order: "asc" },
        select: { id: true, title: true, type: true, order: true },
      },
    },
  });

  const sidebarContentIds = sidebarSections.flatMap((s) =>
    s.contents.map((c) => c.id),
  );
  const sidebarProgress =
    sidebarContentIds.length === 0
      ? []
      : await prisma.contentProgress.findMany({
          where: {
            userId: params.userId,
            contentId: { in: sidebarContentIds },
          },
          select: { contentId: true, completed: true },
        });
  const sidebarCompleted = new Set(
    sidebarProgress.filter((p) => p.completed).map((p) => p.contentId),
  );

  const [userProgress, comments] = await Promise.all([
    prisma.contentProgress.findUnique({
      where: {
        userId_contentId: {
          userId: params.userId,
          contentId: params.contentId,
        },
      },
      select: { completed: true, completedAt: true, score: true },
    }),
    prisma.comment.findMany({
      where: { contentId: params.contentId },
      orderBy: { createdAt: "desc" },
      select: commentWithParentSelect,
    }),
  ]);

  return {
    course: { id: course.id, title: course.title },
    section: { id: content.section.id, title: content.section.title },
    content: {
      id: content.id,
      sectionId: content.sectionId,
      title: content.title,
      description: content.description,
      type: content.type,
      order: content.order,
      createdAt: content.createdAt,
      textUrl: content.textUrl,
      markdownUrl: content.markdownUrl,
      quizUrl: content.quizUrl,
      attempts: content.attempts,
      timelines: content.timelines.map((t) => ({
        title: t.title,
        start: t.start,
        end: t.end,
      })),
      video: content.video
        ? {
            source: content.video.source,
            playlist: content.video.playlist,
            thumbnail: content.video.thumbnail,
            size: content.video.size,
            sprite: content.video.sprite,
            spriteVtt: content.video.spriteVtt,
            materials: content.video.materials,
            subtitles: content.video.subtitles,
            transcriptions: content.video.transcriptions,
          }
        : null,
      capstone: content.capstone
        ? {
            configUrl: content.capstone.configUrl,
            attachments: content.capstone.attachments,
          }
        : null,
      supplements: content.supplements,
      others: content.others,
      quizScores: content.scores,
      progress: userProgress,
    },
    comments: buildCommentTree(comments),
    sidebar: sidebarSections.map((s) => ({
      id: s.id,
      title: s.title,
      order: s.order,
      contents: s.contents.map((c) => ({
        id: c.id,
        title: c.title,
        type: c.type,
        order: c.order,
        completed: sidebarCompleted.has(c.id),
      })),
    })),
  };
}

/**
 * Upsert the user's ``content_progress`` row for the given content
 * and recompute the enrollment-wide progress percentage. The caller
 * is responsible for verifying enrollment and content ownership
 * (already done in the controller via ``getContentView``-style guards).
 *
 * Returns the updated ``ContentProgress`` row and the new enrollment
 * percentage so the client can re-render the sidebar/progress bar
 * without a separate GET.
 */
export async function setContentProgress(params: {
  userId: string;
  courseId: string;
  contentId: string;
  completed: boolean;
  score?: number | null;
}) {
  const content = await prisma.content.findFirst({
    where: {
      id: params.contentId,
      section: { courseId: params.courseId },
    },
    select: { id: true },
  });
  if (!content) throw new NotFoundError("Content not found");

  const updated = await prisma.contentProgress.upsert({
    where: {
      userId_contentId: {
        userId: params.userId,
        contentId: params.contentId,
      },
    },
    create: {
      userId: params.userId,
      contentId: params.contentId,
      completed: params.completed,
      completedAt: params.completed ? new Date() : null,
      score: params.score ?? null,
    },
    update: {
      completed: params.completed,
      completedAt: params.completed ? new Date() : null,
      ...(params.score !== undefined ? { score: params.score } : {}),
    },
    select: {
      completed: true,
      completedAt: true,
      score: true,
    },
  });

  // Recompute enrollment progress: percentage of all contents in
  // the course that are marked completed for this user.
  const [totalContents, completedContents] = await Promise.all([
    prisma.content.count({
      where: { section: { courseId: params.courseId } },
    }),
    prisma.contentProgress.count({
      where: {
        userId: params.userId,
        completed: true,
        content: { section: { courseId: params.courseId } },
      },
    }),
  ]);

  const percent =
    totalContents === 0
      ? 0
      : Math.round((completedContents / totalContents) * 100);

  await prisma.enrollment.update({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    data: {
      progress: percent,
      // ``completedAt`` on the enrollment marks course-level
      // completion. Only set if we just hit 100% so we don't
      // backdate when the user re-visits a completed course.
      ...(percent === 100
        ? { status: "completed", completedAt: new Date() }
        : {}),
    },
  });

  return { progress: updated, percent };
}

/**
 * Record a single quiz attempt. Stores a row in ``quiz_score`` and
 * upserts the user's content-progress so a passing attempt flips
 * ``completed = true``. Mirrors the side effects of
 * ``setContentProgress`` for the enrollment-wide percentage.
 */
export async function recordQuizAttempt(params: {
  userId: string;
  courseId: string;
  contentId: string;
  score: number;
  totalPoints: number;
  earnedPoints: number;
  passed: boolean;
  answers: Array<{
    questionId: string;
    questionType: string;
    correct: boolean;
    earned: number;
    possible: number;
  }>;
}) {
  const content = await prisma.content.findFirst({
    where: {
      id: params.contentId,
      section: { courseId: params.courseId },
      type: "Quiz",
    },
    select: { id: true },
  });
  if (!content) throw new NotFoundError("Quiz content not found");

  const scoreRow = await prisma.quizScore.create({
    data: {
      userId: params.userId,
      contentId: params.contentId,
      score: params.score,
    },
    select: { id: true, score: true, createdAt: true },
  });

  // If passed, mark the content as complete (and propagate to
  // enrollment progress). A failed attempt does NOT un-complete a
  // content the user might have passed on a previous run.
  if (params.passed) {
    await setContentProgress({
      userId: params.userId,
      courseId: params.courseId,
      contentId: params.contentId,
      completed: true,
      score: params.score,
    });
  }

  return { score: scoreRow };
}
