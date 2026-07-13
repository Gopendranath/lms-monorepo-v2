import { keyFromUrl } from "@lms/object";
import { prisma } from "@lms/db";
import { NotFoundError } from "../../lib/errors.js";
import { rethrowIfNotFound } from "../../lib/prisma.js";
import { contentInclude } from "./content.service.js";
import {
  collectContentKeys,
  collectContentPrefixes,
  purgeR2Keys,
  purgeR2Prefixes,
} from "./r2-cleanup.js";

const courseSelect = {
  id: true,
  title: true,
  description: true,
  coverImage: true,
  thumbnail: true,
  authorId: true,
  price: true,
  published: true,
  archived: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, email: true, image: true } },
  _count: { select: { sections: true, enrollments: true } },
} as const;

const courseDetailSelect = {
  ...courseSelect,
  sections: {
    orderBy: { order: "asc" as const },
    include: {
      contents: { orderBy: { order: "asc" as const } },
    },
  },
};

export async function listCourses(params: {
  page?: number;
  limit?: number;
  published?: boolean;
  archived?: boolean;
  authorId?: string;
  search?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.published !== undefined) where.published = params.published;
  if (params.archived !== undefined) where.archived = params.archived;
  if (params.authorId) where.authorId = params.authorId;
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
      select: courseSelect,
      orderBy: { createdAt: "desc" },
    }),
    prisma.course.count({ where }),
  ]);

  return { courses, total, page, limit };
}

export async function getCourseById(id: string) {
  const course = await prisma.course.findUnique({
    where: { id },
    select: courseDetailSelect,
  });
  return course;
}

export async function createCourse(data: {
  title: string;
  description: string;
  authorId: string;
  coverImage?: string;
  thumbnail?: string;
  price?: number;
}) {
  const course = await prisma.course.create({
    data: {
      title: data.title,
      description: data.description,
      authorId: data.authorId,
      coverImage: data.coverImage,
      thumbnail: data.thumbnail,
      price: data.price ?? 0,
    },
    select: courseSelect,
  });
  return course;
}

export async function updateCourse(
  id: string,
  data: Partial<{
    title: string;
    description: string;
    coverImage: string;
    thumbnail: string;
    price: number;
    published: boolean;
    archived: boolean;
  }>,
) {
  try {
    const course = await prisma.course.update({
      where: { id },
      data,
      select: courseSelect,
    });
    return course;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function deleteCourse(id: string) {
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      sections: {
        include: { contents: { include: contentInclude } },
      },
    },
  });
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const keys: string[] = [];
  const prefixes: string[] = [];
  const coverKey = keyFromUrl(course.coverImage ?? "");
  if (coverKey) keys.push(coverKey);
  const thumbKey = keyFromUrl(course.thumbnail ?? "");
  if (thumbKey) keys.push(thumbKey);
  for (const section of course.sections) {
    for (const content of section.contents) {
      keys.push(...collectContentKeys(content));
      prefixes.push(...collectContentPrefixes(content));
    }
  }
  await purgeR2Keys(keys, `course:${id}`);
  await purgeR2Prefixes(prefixes, `course:${id}`);

  try {
    return await prisma.course.delete({
      where: { id },
      select: courseSelect,
    });
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function publishCourse(id: string) {
  try {
    const course = await prisma.course.update({
      where: { id },
      data: { published: true },
      select: courseSelect,
    });
    return course;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function archiveCourse(id: string) {
  try {
    const course = await prisma.course.update({
      where: { id },
      data: { archived: true, published: false },
      select: courseSelect,
    });
    return course;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}
