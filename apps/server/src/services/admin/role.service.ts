import { prisma } from "@lms/db";
import { ForbiddenError, NotFoundError } from "../../lib/errors.js";
import { userRoles, type UserRole } from "@lms/types";
import { getRoleDefaults } from "./permission.service.js";

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  superadmin: "Full access to all platform features and settings.",
  admin: "Manage users, courses, content, enrollments, and platform data.",
  maintainer: "Submit bug reports and edit video timestamps.",
  user: "Standard platform user with no administrative access.",
};

export interface SystemRole {
  name: UserRole;
  description: string;
  permissions: { resource: string; action: string }[];
  userCount: number;
  isSystem: true;
}

function isUserRole(value: string): value is UserRole {
  return (userRoles as readonly string[]).includes(value);
}

async function buildRole(name: UserRole): Promise<SystemRole> {
  const userCount = await prisma.user.count({ where: { role: name } });
  return {
    name,
    description: ROLE_DESCRIPTIONS[name],
    permissions: getRoleDefaults(name),
    userCount,
    isSystem: true,
  };
}

export async function listRoles() {
  const roles = await Promise.all(userRoles.map(buildRole));
  return { roles, total: roles.length };
}

export async function getRoleById(id: string) {
  if (!isUserRole(id)) {
    throw new NotFoundError("Role not found");
  }
  return buildRole(id);
}

export async function createRole() {
  throw new ForbiddenError("System roles cannot be created");
}

export async function updateRole() {
  throw new ForbiddenError("System roles cannot be modified");
}

export async function deleteRole() {
  throw new ForbiddenError("System roles cannot be deleted");
}
