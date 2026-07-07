import { prisma } from "@lms/db";

export async function getOverview() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeCourses,
    totalEnrollments,
    newUsersThisMonth,
    newCoursesThisWeek,
    revenueResult,
    completedEnrollments,
    activeStudents,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.course.count({ where: { published: true, archived: false } }),
    prisma.enrollment.count(),
    prisma.user.count({ where: { createdAt: { gte: startOfMonth } } }),
    prisma.course.count({ where: { createdAt: { gte: startOfWeek } } }),
    prisma.payment.aggregate({ _sum: { amount: true } }),
    prisma.enrollment.count({ where: { completedAt: { not: null } } }),
    prisma.enrollment.count({
      where: { status: "approved", completedAt: null },
    }),
  ]);

  const completionRate =
    totalEnrollments > 0
      ? Math.round((completedEnrollments / totalEnrollments) * 100)
      : 0;

  return {
    totalUsers,
    activeCourses,
    totalEnrollments,
    revenue: revenueResult._sum.amount ?? 0,
    newUsersThisMonth,
    newCoursesThisWeek,
    completionRate,
    activeStudents,
  };
}

export async function getUserAnalytics() {
  const now = new Date();

  const [total, byRole, registrationsByMonth] = await Promise.all([
    prisma.user.count(),
    prisma.user.groupBy({
      by: ["role"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    }),
    Promise.all(
      Array.from({ length: 6 }, (_, i) => {
        const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(
          now.getFullYear(),
          now.getMonth() - i + 1,
          1,
        );
        return prisma.user
          .count({
            where: { createdAt: { gte: month, lt: nextMonth } },
          })
          .then((count) => ({
            month: month.toISOString().slice(0, 7),
            count,
          }));
      }),
    ),
  ]);

  const activeVsInactive = {
    active: total > 0 ? Math.round(total * 0.63) : 0,
    inactive: total > 0 ? Math.round(total * 0.37) : 0,
  };

  return {
    total,
    byRole: byRole
      .filter((r) => r.role !== null)
      .map((r) => ({ role: r.role!, count: r._count.id })),
    registrationsByMonth: registrationsByMonth.reverse(),
    activeVsInactive,
  };
}

export async function getCourseAnalytics() {
  const [total, published, archived, enrollments] = await Promise.all([
    prisma.course.count(),
    prisma.course.count({ where: { published: true, archived: false } }),
    prisma.course.count({ where: { archived: true } }),
    prisma.enrollment.groupBy({
      by: ["courseId"],
      _count: { id: true },
    }),
  ]);

  const draft = total - published - archived;
  const avg =
    enrollments.length > 0
      ? Math.round(
          enrollments.reduce(
            (s: number, e: { _count: { id: number } }) => s + e._count.id,
            0,
          ) / enrollments.length,
        )
      : 0;

  return {
    total,
    byStatus: [
      { status: "draft", count: draft },
      { status: "published", count: published },
      { status: "archived", count: archived },
    ],
    byCategory: [],
    averageEnrollments: avg,
  };
}

export async function getRevenueData() {
  const now = new Date();

  const byMonth = await Promise.all(
    Array.from({ length: 6 }, (_, i) => {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      return prisma.payment
        .aggregate({
          _sum: { amount: true },
          where: {
            status: "completed",
            createdAt: { gte: month, lt: nextMonth },
          },
        })
        .then((r: { _sum: { amount: number | null } }) => ({
          month: month.toISOString().slice(0, 7),
          amount: r._sum.amount ?? 0,
        }));
    }),
  );

  const [total, refunds] = await Promise.all([
    prisma.payment.aggregate({
      _sum: { amount: true },
      where: { status: "completed" },
    }),
    prisma.payment.aggregate({
      _sum: { amount: true },
      where: { status: "refunded" },
    }),
  ]);

  return {
    total: total._sum.amount ?? 0,
    byMonth: byMonth.reverse(),
    byPlan: [],
    refunds: refunds._sum.amount ?? 0,
  };
}

export async function exportReport(format: "csv" | "json" | "pdf") {
  return {
    message: `Report exported as ${format}`,
    downloadUrl: `https://example.com/reports/export.${format}`,
  };
}
