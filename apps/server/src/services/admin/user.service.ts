import { prisma } from "@lms/db";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { rethrowIfNotFound } from "../../lib/prisma.js";
import { getUserPermissions } from "../../lib/permissions-cache.js";
import { seedDefaultPermissionsForUser } from "./permission.service.js";
import type {
  CreateUserInput,
  UpdateUserInput,
  SetUserRoleInput,
  ToggleUserBanInput,
  UserRole,
} from "@lms/types";

function selectUser() {
  return {
    id: true,
    name: true,
    email: true,
    emailVerified: true,
    image: true,
    role: true,
    banned: true,
    banReason: true,
    banExpires: true,
    createdAt: true,
    updatedAt: true,
  } as const;
}

export async function listUsers(params: {
  page?: number;
  limit?: number;
  role?: UserRole;
  search?: string;
}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(params.limit) || 10));
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.role) where.role = params.role;
  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: "insensitive" } },
      { email: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      select: selectUser(),
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total, page, limit };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: selectUser(),
  });
  if (!user) throw new NotFoundError("User not found");

  const effectivePermissions = await getUserEffectivePermissions(
    user.id,
    user.role,
  );
  return { ...user, effectivePermissions };
}

async function getUserEffectivePermissions(
  userId: string,
  role: string | null,
) {
  if (role === "superadmin") return ["*:all"];
  const perms = await getUserPermissions(userId);
  return Array.from(perms);
}

export async function createUser(data: CreateUserInput) {
  if (data.role === "superadmin") {
    throw new ForbiddenError("Cannot create a superadmin user");
  }

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });
  if (existing) {
    throw new ValidationError("A user with this email already exists");
  }

  const user = await prisma.user.create({
    data: {
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      role: data.role ?? "user",
      emailVerified: data.emailVerified ?? false,
    },
    select: selectUser(),
  });

  // Seed per-user default permissions based on the assigned role.
  await seedDefaultPermissionsForUser(
    user.id,
    (user.role ?? "user") as UserRole,
  );

  return user;
}

export async function updateUser(id: string, data: UpdateUserInput) {
  if (data.email) {
    const existing = await prisma.user.findFirst({
      where: { email: data.email, NOT: { id } },
      select: { id: true },
    });
    if (existing) {
      throw new ValidationError("A user with this email already exists");
    }
  }

  try {
    const user = await prisma.user.update({
      where: { id },
      data,
      select: selectUser(),
    });
    return user;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function deleteUser(id: string, currentUserId?: string) {
  // Load the target user to enforce superadmin self-protection.
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });
  if (!target) throw new NotFoundError("User not found");

  if (target.role === "superadmin") {
    throw new ForbiddenError("Cannot delete a superadmin");
  }
  if (currentUserId && id === currentUserId) {
    throw new ForbiddenError("You cannot delete yourself");
  }

  try {
    await prisma.user.delete({ where: { id } });
    return { id };
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function setUserRole(
  id: string,
  data: SetUserRoleInput,
  currentUserId?: string,
) {
  if (data.role === "superadmin") {
    throw new ForbiddenError("Cannot promote a user to superadmin");
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });
  if (!target) throw new NotFoundError("User not found");

  // Superadmin can never be demoted.
  if (target.role === "superadmin") {
    throw new ForbiddenError("Cannot demote a superadmin");
  }

  // Prevent changing your own role (lockout protection).
  if (currentUserId && id === currentUserId && data.role !== target.role) {
    throw new ForbiddenError("You cannot change your own role");
  }

  const roleChanged = data.role !== target.role;

  try {
    const user = await prisma.user.update({
      where: { id },
      data: { role: data.role },
      select: selectUser(),
    });

    // When the role changes, reset this user's permissions to the new
    // role's default. The superadmin can still customize per-user
    // permissions afterwards via the user detail page editor.
    if (roleChanged) {
      await seedDefaultPermissionsForUser(user.id, data.role);
    }

    return user;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}

export async function toggleUserBan(id: string, data: ToggleUserBanInput) {
  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        banned: data.banned,
        banReason: data.banned ? (data.banReason ?? null) : null,
      },
      select: selectUser(),
    });
    return user;
  } catch (err) {
    rethrowIfNotFound(err);
  }
}
