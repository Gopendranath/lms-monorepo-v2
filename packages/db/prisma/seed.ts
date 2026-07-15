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

type SeedUser = {
  id: string;
  name: string;
  email: string;
  role: "superadmin" | "admin" | "maintainer" | "user";
  password: string;
};

const USERS: SeedUser[] = [
  {
    id: "seed-superadmin-1",
    name: "Super Admin",
    email: "superadmin@lms.com",
    role: "superadmin",
    password: "SuperAdmin123",
  },
  {
    id: "seed-admin-1",
    name: "Admin User",
    email: "admin@lms.com",
    role: "admin",
    password: "Admin@123",
  },
  {
    id: "seed-maintainer-1",
    name: "Maintainer User",
    email: "maintainer@lms.com",
    role: "maintainer",
    password: "Maint@123",
  },
  {
    id: "seed-student-1",
    name: "Alice Student",
    email: "student@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-2",
    name: "Bob Student",
    email: "bob@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-3",
    name: "Carol Student",
    email: "carol@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-4",
    name: "David Student",
    email: "david@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-5",
    name: "Eve Student",
    email: "eve@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-6",
    name: "Frank Student",
    email: "frank@lms.com",
    role: "user",
    password: "Stud@123",
  },
  {
    id: "seed-student-7",
    name: "Grace Student",
    email: "grace@lms.com",
    role: "user",
    password: "Stud@123",
  },
];

const ADMIN_PERMS: { resource: string; action: string }[] = [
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

const MAINTAINER_PERMS: { resource: string; action: string }[] = [
  { resource: "bug-report", action: "create" },
  { resource: "bug-report", action: "read" },
  { resource: "video-timestamp", action: "edit" },
];

async function seedPermissionsFor(
  userId: string,
  perms: { resource: string; action: string }[],
) {
  await prisma.userPermission.deleteMany({ where: { userId } });
  if (perms.length === 0) return;
  await prisma.userPermission.createMany({
    data: perms.map((p) => ({
      userId,
      resource: p.resource,
      action: p.action,
    })),
  });
}

async function main() {
  console.log("Seeding users...");

  for (const u of USERS) {
    const passwordHash = await hash(u.password);

    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, emailVerified: true },
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        role: u.role,
      },
    });

    await prisma.account.upsert({
      where: { id: `seed-acc-${user.id}` },
      update: { password: passwordHash },
      create: {
        id: `seed-acc-${user.id}`,
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });

    if (u.role === "superadmin" || u.role === "admin") {
      await seedPermissionsFor(user.id, ADMIN_PERMS);
    } else if (u.role === "maintainer") {
      await seedPermissionsFor(user.id, MAINTAINER_PERMS);
    } else {
      await seedPermissionsFor(user.id, []);
    }

    console.log(`  ${u.email} (${u.name}) — ${u.role}`);
  }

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
