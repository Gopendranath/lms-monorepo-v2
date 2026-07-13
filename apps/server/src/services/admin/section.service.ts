import { prisma } from "@lms/db";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import type { CreateSectionInput, UpdateSectionInput } from "@lms/types";
import { contentInclude } from "./content.service.js";
import {
  collectContentKeys,
  collectContentPrefixes,
  purgeR2Keys,
  purgeR2Prefixes,
} from "./r2-cleanup.js";

/**
 * Renumber every section in a course atomically using a 2-phase write so the
 * unique (courseId, order) constraint is never violated mid-transaction. See
 * `renumberContentsInTransaction` in `content.service.ts` for the same pattern.
 */
async function renumberSectionsInTransaction(
  courseId: string,
  orderedIds: string[],
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
) {
  const uniqueIds = Array.from(new Set(orderedIds));
  if (uniqueIds.length !== orderedIds.length) {
    throw new ConflictError("orderedIds must be unique");
  }

  const siblings = await tx.section.findMany({
    where: { courseId },
    select: { id: true },
  });
  const siblingIds = new Set(siblings.map((s) => s.id));
  const requested = new Set(orderedIds);
  if (
    siblingIds.size !== orderedIds.length ||
    [...siblingIds].some((id) => !requested.has(id))
  ) {
    throw new ConflictError(
      "orderedIds must contain every section in the course exactly once",
    );
  }

  for (let i = 0; i < orderedIds.length; i++) {
    await tx.section.update({
      where: { id: orderedIds[i]! },
      data: { order: -(i + 1) },
    });
  }
  for (let i = 0; i < orderedIds.length; i++) {
    await tx.section.update({
      where: { id: orderedIds[i]! },
      data: { order: i },
    });
  }
}

const sectionSelect = {
  id: true,
  courseId: true,
  title: true,
  description: true,
  order: true,
  isPublic: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { contents: true } },
} as const;

export async function listSections(params: {
  courseId: string;
  page?: number;
  limit?: number;
}) {
  const page = params.page || 1;
  const limit = params.limit || 50;
  const skip = (page - 1) * limit;

  const [sections, total] = await Promise.all([
    prisma.section.findMany({
      where: { courseId: params.courseId },
      skip,
      take: limit,
      select: sectionSelect,
      orderBy: { order: "asc" },
    }),
    prisma.section.count({ where: { courseId: params.courseId } }),
  ]);

  return { sections, total, page, limit };
}

export async function getSectionById(id: string) {
  const section = await prisma.section.findUnique({
    where: { id },
    select: {
      ...sectionSelect,
      contents: {
        orderBy: { order: "asc" as const },
        select: {
          id: true,
          title: true,
          type: true,
          order: true,
          createdAt: true,
        },
      },
    },
  });
  return section;
}

async function ensureCourseExists(courseId: string) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });
  if (!course) throw new NotFoundError("Course not found");
  return course;
}

export async function createSection(
  courseId: string,
  data: CreateSectionInput,
) {
  await ensureCourseExists(courseId);

  const section = await prisma.$transaction(async (tx) => {
    let order: number;
    if (typeof data.order === "number") {
      const existing = await tx.section.findFirst({
        where: { courseId, order: data.order },
        select: { id: true },
      });
      if (existing) {
        const toShift = await tx.section.findMany({
          where: { courseId, order: { gte: data.order } },
          select: { id: true, order: true },
          orderBy: { order: "asc" },
        });
        for (let i = 0; i < toShift.length; i++) {
          const row = toShift[i]!;
          await tx.section.update({
            where: { id: row.id },
            data: { order: -(row.order + 1) },
          });
        }
        for (let i = 0; i < toShift.length; i++) {
          const row = toShift[i]!;
          await tx.section.update({
            where: { id: row.id },
            data: { order: row.order + 1 },
          });
        }
      }
      order = data.order;
    } else {
      const max = await tx.section.aggregate({
        where: { courseId },
        _max: { order: true },
      });
      order = (max._max.order ?? -1) + 1;
    }

    return tx.section.create({
      data: {
        courseId,
        title: data.title,
        description: data.description,
        order,
        isPublic: data.isPublic ?? false,
      },
      select: sectionSelect,
    });
  });
  return section;
}

export async function updateSection(id: string, data: UpdateSectionInput) {
  try {
    const existing = await prisma.section.findUnique({
      where: { id },
      select: { id: true, courseId: true, order: true },
    });
    if (!existing) return null;

    if (typeof data.order === "number" && data.order !== existing.order) {
      await prisma.$transaction(async (tx) => {
        const collision = await tx.section.findFirst({
          where: {
            courseId: existing.courseId,
            order: data.order,
            id: { not: id },
          },
          select: { id: true },
        });
        if (collision) {
          const toShift = await tx.section.findMany({
            where: {
              courseId: existing.courseId,
              order: { gte: data.order, lt: existing.order },
              id: { not: id },
            },
            select: { id: true, order: true },
            orderBy: { order: "asc" },
          });
          for (let i = 0; i < toShift.length; i++) {
            const row = toShift[i]!;
            await tx.section.update({
              where: { id: row.id },
              data: { order: -(row.order + 1) },
            });
          }
          for (let i = 0; i < toShift.length; i++) {
            const row = toShift[i]!;
            await tx.section.update({
              where: { id: row.id },
              data: { order: row.order + 1 },
            });
          }
        }
        await tx.section.update({
          where: { id },
          data: { order: data.order },
        });
      });
    }

    const { order, ...rest } = data;
    void order;
    return prisma.section.update({
      where: { id },
      data: rest,
      select: sectionSelect,
    });
  } catch {
    return null;
  }
}

export async function reorderSections(courseId: string, orderedIds: string[]) {
  await ensureCourseExists(courseId);
  await prisma.$transaction(async (tx) => {
    await renumberSectionsInTransaction(courseId, orderedIds, tx);
  });
  return prisma.section.findMany({
    where: { courseId },
    select: { id: true, order: true },
    orderBy: { order: "asc" },
  });
}

export async function deleteSection(id: string) {
  try {
    const section = await prisma.section.findUnique({
      where: { id },
      include: { contents: { include: contentInclude } },
    });
    if (!section) return null;

    const keys: string[] = [];
    const prefixes: string[] = [];
    for (const content of section.contents) {
      keys.push(...collectContentKeys(content));
      prefixes.push(...collectContentPrefixes(content));
    }
    await purgeR2Keys(keys, `section:${id}`);
    await purgeR2Prefixes(prefixes, `section:${id}`);

    const deleted = await prisma.section.delete({
      where: { id },
      select: sectionSelect,
    });
    return deleted;
  } catch {
    return null;
  }
}
