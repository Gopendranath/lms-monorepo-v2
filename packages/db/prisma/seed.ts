import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import "dotenv/config";

const connectionString = `${process.env.DATABASE_URL}`;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function hash(password: string) {
  return hashPassword(password);
}

async function main() {
  console.log("Seeding database...");

  // ── Users ────────────────────────────────────
  const superPass = await hash("SuperAdmin123");
  const adminPass = await hash("Admin@123");
  const maintPass = await hash("Maint@123");
  const studPass = await hash("Stud@123");

  const superadmin = await prisma.user.upsert({
    where: { email: "superadmin@lms.com" },
    update: { role: "superadmin" },
    create: {
      id: "seed-superadmin-1",
      name: "Super Admin",
      email: "superadmin@lms.com",
      emailVerified: true,
      role: "superadmin",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-acc-superadmin" },
    update: { password: superPass },
    create: {
      id: "seed-acc-superadmin",
      accountId: superadmin.id,
      providerId: "credential",
      userId: superadmin.id,
      password: superPass,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@lms.com" },
    update: { role: "admin" },
    create: {
      id: "seed-admin-1",
      name: "Admin User",
      email: "admin@lms.com",
      emailVerified: true,
      role: "admin",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-acc-admin" },
    update: { password: adminPass },
    create: {
      id: "seed-acc-admin",
      accountId: admin.id,
      providerId: "credential",
      userId: admin.id,
      password: adminPass,
    },
  });

  const maintainer = await prisma.user.upsert({
    where: { email: "maintainer@lms.com" },
    update: { role: "maintainer" },
    create: {
      id: "seed-maintainer-1",
      name: "Maintainer User",
      email: "maintainer@lms.com",
      emailVerified: true,
      role: "maintainer",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-acc-maintainer" },
    update: { password: maintPass },
    create: {
      id: "seed-acc-maintainer",
      accountId: maintainer.id,
      providerId: "credential",
      userId: maintainer.id,
      password: maintPass,
    },
  });

  const student1 = await prisma.user.upsert({
    where: { email: "student@lms.com" },
    update: { role: "user" },
    create: {
      id: "seed-student-1",
      name: "Alice Student",
      email: "student@lms.com",
      emailVerified: true,
      role: "user",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-acc-student1" },
    update: { password: studPass },
    create: {
      id: "seed-acc-student1",
      accountId: student1.id,
      providerId: "credential",
      userId: student1.id,
      password: studPass,
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: "bob@lms.com" },
    update: { role: "user" },
    create: {
      id: "seed-student-2",
      name: "Bob Student",
      email: "bob@lms.com",
      emailVerified: true,
      role: "user",
    },
  });

  await prisma.account.upsert({
    where: { id: "seed-acc-student2" },
    update: { password: studPass },
    create: {
      id: "seed-acc-student2",
      accountId: student2.id,
      providerId: "credential",
      userId: student2.id,
      password: studPass,
    },
  });

  // ── Course ────────────────────────────────────
  const course = await prisma.course.upsert({
    where: { id: "seed-course-1" },
    update: {},
    create: {
      id: "seed-course-1",
      title: "Introduction to Web Development",
      description:
        "Learn HTML, CSS, and JavaScript from scratch. Build real-world projects.",
      authorId: maintainer.id,
      price: 49.99,
      published: true,
    },
  });

  // ── Sections ──────────────────────────────────
  const section1 = await prisma.section.upsert({
    where: { id: "seed-section-1" },
    update: {},
    create: {
      id: "seed-section-1",
      courseId: course.id,
      title: "Getting Started",
      description: "Fundamentals of web development",
      order: 1,
    },
  });

  const section2 = await prisma.section.upsert({
    where: { id: "seed-section-2" },
    update: {},
    create: {
      id: "seed-section-2",
      courseId: course.id,
      title: "HTML & CSS Basics",
      description: "Structure and style your web pages",
      order: 2,
    },
  });

  // ── Content: Video ────────────────────────────
  const videoContent = await prisma.content.upsert({
    where: { id: "seed-content-video" },
    update: {},
    create: {
      id: "seed-content-video",
      sectionId: section1.id,
      title: "Introduction to HTML",
      description: "A comprehensive introduction to HTML5",
      type: "Video",
      order: 1,
    },
  });

  await prisma.videoContent.upsert({
    where: { contentId: videoContent.id },
    update: {},
    create: {
      contentId: videoContent.id,
      source: "https://example.com/videos/intro.mp4",
      thumbnail: "https://example.com/thumbnails/intro.jpg",
      size: 52428800,
    },
  });

  // ── Content: Text ─────────────────────────────
  await prisma.content.upsert({
    where: { id: "seed-content-text" },
    update: {},
    create: {
      id: "seed-content-text",
      sectionId: section1.id,
      title: "Web Development Overview",
      description: "Read about the history of the web",
      type: "Text",
      order: 2,
      textUrl: "https://example.com/texts/web-overview.md",
    },
  });

  // ── Content: Quiz ─────────────────────────────
  const quizContent = await prisma.content.upsert({
    where: { id: "seed-content-quiz" },
    update: {},
    create: {
      id: "seed-content-quiz",
      sectionId: section1.id,
      title: "HTML Fundamentals Quiz",
      description: "Test your knowledge of HTML basics",
      type: "Quiz",
      order: 3,
      quizUrl: "https://example.com/quizzes/html-fundamentals",
      attempts: 3,
    },
  });

  await prisma.quizScore.upsert({
    where: { id: "seed-score-1" },
    update: {},
    create: {
      id: "seed-score-1",
      contentId: quizContent.id,
      userId: student1.id,
      score: 85,
    },
  });

  await prisma.quizScore.upsert({
    where: { id: "seed-score-2" },
    update: {},
    create: {
      id: "seed-score-2",
      contentId: quizContent.id,
      userId: student2.id,
      score: 92,
    },
  });

  // ── Content: Capstone ─────────────────────────
  const capstoneContent = await prisma.content.upsert({
    where: { id: "seed-content-capstone" },
    update: {},
    create: {
      id: "seed-content-capstone",
      sectionId: section2.id,
      title: "Build a Portfolio Site",
      description: "Final project: build your personal portfolio",
      type: "Capstone",
      order: 1,
    },
  });

  await prisma.capstoneContent.upsert({
    where: { contentId: capstoneContent.id },
    update: {},
    create: {
      contentId: capstoneContent.id,
      configUrl: "https://example.com/capstone/portfolio-config.json",
    },
  });

  // ── Content: Supplementary ────────────────────
  const suppContent = await prisma.content.upsert({
    where: { id: "seed-content-supp" },
    update: {},
    create: {
      id: "seed-content-supp",
      sectionId: section2.id,
      title: "CSS Cheat Sheet",
      description: "Quick reference for CSS properties",
      type: "Supplementary",
      order: 2,
    },
  });

  await prisma.supplement.upsert({
    where: { id: "seed-supp-1" },
    update: {},
    create: {
      id: "seed-supp-1",
      contentId: suppContent.id,
      filename: "css-cheatsheet.pdf",
      size: "245760",
      filetype: "application/pdf",
      url: "https://example.com/supplements/css-cheatsheet.pdf",
    },
  });

  // ── Content: Other ────────────────────────────
  const otherContent = await prisma.content.upsert({
    where: { id: "seed-content-other" },
    update: {},
    create: {
      id: "seed-content-other",
      sectionId: section2.id,
      title: "Project Assets",
      description: "Downloadable starter files and assets",
      type: "Other",
      order: 3,
    },
  });

  await prisma.otherFile.upsert({
    where: { id: "seed-other-1" },
    update: {},
    create: {
      id: "seed-other-1",
      contentId: otherContent.id,
      filename: "starter-template.zip",
      size: "1048576",
      filetype: "application/zip",
      url: "https://example.com/assets/starter-template.zip",
    },
  });

  // ── Timeline & Heatmap (for video content) ────
  await prisma.timeline.upsert({
    where: { id: "seed-timeline-1" },
    update: {},
    create: {
      id: "seed-timeline-1",
      contentId: videoContent.id,
      title: "Introduction",
      start: "00:00:00",
      end: "00:01:30",
    },
  });

  await prisma.timeline.upsert({
    where: { id: "seed-timeline-2" },
    update: {},
    create: {
      id: "seed-timeline-2",
      contentId: videoContent.id,
      title: "HTML Structure",
      start: "00:01:30",
      end: "00:05:00",
    },
  });

  await prisma.heatmapEntry.upsert({
    where: { id: "seed-heatmap-1" },
    update: {},
    create: {
      id: "seed-heatmap-1",
      contentId: videoContent.id,
      time: 0,
      value: 10,
    },
  });

  await prisma.heatmapEntry.upsert({
    where: { id: "seed-heatmap-2" },
    update: {},
    create: {
      id: "seed-heatmap-2",
      contentId: videoContent.id,
      time: 30,
      value: 25,
    },
  });

  // ── Enrollments ───────────────────────────────
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student1.id, courseId: course.id } },
    update: {},
    create: {
      id: "seed-enroll-1",
      courseId: course.id,
      userId: student1.id,
      status: "active",
      progress: 45,
    },
  });

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student2.id, courseId: course.id } },
    update: {},
    create: {
      id: "seed-enroll-2",
      courseId: course.id,
      userId: student2.id,
      status: "active",
      progress: 72,
    },
  });

  // ── Comments ──────────────────────────────────
  await prisma.comment.upsert({
    where: { id: "seed-comment-1" },
    update: {},
    create: {
      id: "seed-comment-1",
      contentId: videoContent.id,
      userId: student1.id,
      text: "Great introduction! The examples were very helpful.",
    },
  });

  await prisma.comment.upsert({
    where: { id: "seed-comment-2" },
    update: {},
    create: {
      id: "seed-comment-2",
      contentId: videoContent.id,
      userId: student2.id,
      text: "Could you explain the doctype declaration in more detail?",
    },
  });

  // ── Content Notes & Progress ──────────────────
  await prisma.contentNote.upsert({
    where: { id: "seed-note-1" },
    update: {},
    create: {
      id: "seed-note-1",
      contentId: videoContent.id,
      userId: student1.id,
      text: "Remember to use semantic HTML tags like <header> and <main>",
    },
  });

  await prisma.contentProgress.upsert({
    where: {
      userId_contentId: { userId: student1.id, contentId: videoContent.id },
    },
    update: {},
    create: {
      id: "seed-progress-1",
      contentId: videoContent.id,
      userId: student1.id,
      completed: true,
      completedAt: new Date(),
      score: 100,
    },
  });

  // ── System Settings ───────────────────────────
  await prisma.systemSetting.upsert({
    where: { id: "seed-setting-1" },
    update: {},
    create: {
      id: "seed-setting-1",
      key: "platform_name",
      value: "LMS Platform",
    },
  });

  await prisma.systemSetting.upsert({
    where: { id: "seed-setting-2" },
    update: {},
    create: {
      id: "seed-setting-2",
      key: "registration_enabled",
      value: "true",
    },
  });

  await prisma.systemSetting.upsert({
    where: { id: "seed-setting-3" },
    update: {},
    create: {
      id: "seed-setting-3",
      key: "default_role",
      value: "user",
    },
  });

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
  });

  console.log("\nSeeded users:");
  for (const u of users) {
    console.log(`  ${u.email} (${u.name}) — ${u.role}`);
  }

  // ── Per-user default permissions by role (superadmin is always full) ──
  // admin: all scopes (every resource + action)
  const adminDefaults: { resource: string; action: string }[] = [
    { resource: "user", action: "create" },
    { resource: "user", action: "list" },
    { resource: "user", action: "get" },
    { resource: "user", action: "update" },
    { resource: "user", action: "delete" },
    { resource: "user", action: "set-role" },
    { resource: "user", action: "ban" },
    { resource: "user", action: "impersonate" },
    { resource: "user", action: "set-password" },
    { resource: "user", action: "set-email" },
    { resource: "session", action: "list" },
    { resource: "session", action: "revoke" },
    { resource: "session", action: "delete" },
    { resource: "admin", action: "create" },
    { resource: "admin", action: "delete" },
    { resource: "admin", action: "list" },
    { resource: "maintainer", action: "assign" },
    { resource: "maintainer", action: "revoke" },
    { resource: "course", action: "create" },
    { resource: "course", action: "read" },
    { resource: "course", action: "update" },
    { resource: "course", action: "delete" },
    { resource: "course", action: "publish" },
    { resource: "course", action: "archive" },
    { resource: "content", action: "create" },
    { resource: "content", action: "read" },
    { resource: "content", action: "update" },
    { resource: "content", action: "delete" },
    { resource: "content", action: "publish" },
    { resource: "enrollment", action: "create" },
    { resource: "enrollment", action: "read" },
    { resource: "enrollment", action: "update" },
    { resource: "enrollment", action: "delete" },
    { resource: "enrollment", action: "approve" },
    { resource: "system", action: "read" },
    { resource: "system", action: "update" },
    { resource: "audit-log", action: "read" },
    { resource: "audit-log", action: "export" },
    { resource: "bug-report", action: "create" },
    { resource: "bug-report", action: "read" },
    { resource: "video-timestamp", action: "edit" },
    { resource: "analytics", action: "read" },
    { resource: "analytics", action: "export" },
  ];

  // maintainer: only bug-report and video-timestamp scopes
  const maintainerDefaults: { resource: string; action: string }[] = [
    { resource: "bug-report", action: "create" },
    { resource: "bug-report", action: "read" },
    { resource: "video-timestamp", action: "edit" },
  ];

  // user: no permissions by default
  const userDefaults: { resource: string; action: string }[] = [];

  async function seedPermissionsFor(
    userId: string,
    perms: { resource: string; action: string }[],
  ) {
    await prisma.userPermission.deleteMany({ where: { userId } });
    for (const p of perms) {
      await prisma.userPermission.create({
        data: { userId, resource: p.resource, action: p.action },
      });
    }
  }

  await seedPermissionsFor(superadmin.id, adminDefaults);
  await seedPermissionsFor(admin.id, adminDefaults);
  await seedPermissionsFor(maintainer.id, maintainerDefaults);
  await seedPermissionsFor(student1.id, userDefaults);
  await seedPermissionsFor(student2.id, userDefaults);

  console.log(
    `\nSeeded per-user permissions: superadmin=${adminDefaults.length}, admin=${adminDefaults.length}, maintainer=${maintainerDefaults.length}, user=${userDefaults.length}`,
  );

  console.log("\nSeed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
