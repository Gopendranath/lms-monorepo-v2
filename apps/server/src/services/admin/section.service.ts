import { prisma } from "@lms/db";
import { NotFoundError } from "../../lib/errors.js";
import type { CreateSectionInput, UpdateSectionInput } from "@lms/types";
import { contentInclude } from "./content.service.js";
import { collectContentKeys, purgeR2Keys } from "./r2-cleanup.js";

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

  const maxOrder = await prisma.section.aggregate({
    where: { courseId },
    _max: { order: true },
  });

  const section = await prisma.section.create({
    data: {
      courseId,
      title: data.title,
      description: data.description,
      order: data.order ?? (maxOrder._max.order ?? 0) + 1,
      isPublic: data.isPublic ?? false,
    },
    select: sectionSelect,
  });
  return section;
}

export async function updateSection(id: string, data: UpdateSectionInput) {
  try {
    const section = await prisma.section.update({
      where: { id },
      data,
      select: sectionSelect,
    });
    return section;
  } catch {
    return null;
  }
}

export async function deleteSection(id: string) {
  try {
    const section = await prisma.section.findUnique({
      where: { id },
      include: { contents: { include: contentInclude } },
    });
    if (!section) return null;

    const keys: string[] = [];
    for (const content of section.contents) {
      keys.push(...collectContentKeys(content));
    }
    await purgeR2Keys(keys, `section:${id}`);

    const deleted = await prisma.section.delete({
      where: { id },
      select: sectionSelect,
    });
    return deleted;
  } catch {
    return null;
  }
}
