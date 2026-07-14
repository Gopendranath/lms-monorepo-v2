import { prisma } from "@lms/db";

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
