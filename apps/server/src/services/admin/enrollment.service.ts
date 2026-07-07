import { prisma } from "@lms/db";

const enrollmentSelect = {
  id: true,
  status: true,
  progress: true,
  enrolledAt: true,
  completedAt: true,
  userId: true,
  courseId: true,
  user: { select: { id: true, name: true, email: true, image: true } },
  course: { select: { id: true, title: true } },
} as const;

export async function listEnrollments(params: {
  page?: number;
  limit?: number;
  status?: string;
  courseId?: string;
  userId?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.status) where.status = params.status;
  if (params.courseId) where.courseId = params.courseId;
  if (params.userId) where.userId = params.userId;

  const [enrollments, total] = await Promise.all([
    prisma.enrollment.findMany({
      where,
      skip,
      take: limit,
      select: enrollmentSelect,
      orderBy: { enrolledAt: "desc" },
    }),
    prisma.enrollment.count({ where }),
  ]);

  return { enrollments, total, page, limit };
}

export async function createEnrollment(data: {
  userId: string;
  courseId: string;
}) {
  const enrollment = await prisma.enrollment.create({
    data: {
      userId: data.userId,
      courseId: data.courseId,
      status: "pending",
    },
    select: enrollmentSelect,
  });
  return enrollment;
}

export async function approveEnrollment(id: string, status: string) {
  try {
    const enrollment = await prisma.enrollment.update({
      where: { id },
      data: { status },
      select: enrollmentSelect,
    });
    return enrollment;
  } catch {
    return null;
  }
}

export async function removeEnrollment(id: string) {
  try {
    const enrollment = await prisma.enrollment.delete({
      where: { id },
      select: enrollmentSelect,
    });
    return enrollment;
  } catch {
    return null;
  }
}
