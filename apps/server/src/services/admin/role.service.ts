import { prisma } from "@lms/db";

export async function listRoles() {
  const roles = await prisma.user.groupBy({
    by: ["role"],
    _count: { id: true },
    orderBy: { role: "asc" },
  });

  const roleList = roles
    .filter((r) => r.role !== null)
    .map((r) => ({
      name: r.role!,
      userCount: r._count.id,
    }));

  return { roles: roleList, total: roleList.length };
}

export async function getRoleById(_id: string) {
  return null;
}

export async function createRole(data: {
  name: string;
  description: string;
  permissions: string[];
}) {
  return {
    id: crypto.randomUUID(),
    ...data,
    isSystem: false,
    userCount: 0,
    createdAt: new Date().toISOString(),
  };
}

export async function updateRole(_id: string, _data: Record<string, unknown>) {
  return null;
}

export async function deleteRole(_id: string) {
  return null;
}
