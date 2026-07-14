import { prisma } from "@lms/db";
import { ConflictError, NotFoundError } from "../../lib/errors.js";

const myEnrollmentSelect = {
  id: true,
  status: true,
  progress: true,
  enrolledAt: true,
  completedAt: true,
  courseId: true,
  course: {
    select: {
      id: true,
      title: true,
      description: true,
      thumbnail: true,
      coverImage: true,
      price: true,
      author: { select: { id: true, name: true, image: true } },
    },
  },
} as const;

export async function listMyEnrollments(params: {
  userId: string;
  page?: number;
  limit?: number;
  status?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 10;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = { userId: params.userId };
  if (params.status) where.status = params.status;

  const [enrollments, total] = await Promise.all([
    prisma.enrollment.findMany({
      where,
      skip,
      take: limit,
      select: myEnrollmentSelect,
      orderBy: { enrolledAt: "desc" },
    }),
    prisma.enrollment.count({ where }),
  ]);

  return { enrollments, total, page, limit };
}

export async function enrollSelf(params: { userId: string; courseId: string }) {
  const course = await prisma.course.findFirst({
    where: { id: params.courseId, published: true, archived: false },
    select: { id: true, price: true },
  });
  if (!course) {
    throw new NotFoundError("Course not found or not available");
  }

  const existing = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    select: { id: true, status: true },
  });
  if (existing) {
    throw new ConflictError("Already enrolled in this course");
  }

  const initialStatus = course.price > 0 ? "pending_payment" : "active";

  const enrollment = await prisma.enrollment.create({
    data: {
      userId: params.userId,
      courseId: params.courseId,
      status: initialStatus,
    },
    select: myEnrollmentSelect,
  });

  return enrollment;
}

export async function unenrollSelf(params: {
  userId: string;
  courseId: string;
}) {
  const existing = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new NotFoundError("Not enrolled in this course");
  }

  await prisma.enrollment.delete({
    where: { id: existing.id },
  });

  return { id: existing.id, courseId: params.courseId };
}
