import { prisma } from "@lms/db";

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
  role?: string;
  search?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 10;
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
  return user;
}

export async function createUser(data: {
  id?: string;
  name: string;
  email: string;
  role?: string;
  image?: string;
  emailVerified?: boolean;
}) {
  const user = await prisma.user.create({
    data: {
      id: data.id ?? crypto.randomUUID(),
      name: data.name,
      email: data.email,
      role: data.role ?? "user",
      image: data.image,
      emailVerified: data.emailVerified ?? false,
    },
    select: selectUser(),
  });
  return user;
}

export async function updateUser(
  id: string,
  data: Partial<{
    name: string;
    email: string;
    role: string;
    image: string;
    banned: boolean;
    banReason: string;
    banExpires: Date;
  }>,
) {
  try {
    const user = await prisma.user.update({
      where: { id },
      data,
      select: selectUser(),
    });
    return user;
  } catch {
    return null;
  }
}

export async function deleteUser(id: string) {
  try {
    const user = await prisma.user.delete({
      where: { id },
      select: selectUser(),
    });
    return user;
  } catch {
    return null;
  }
}

export async function setUserRole(id: string, role: string) {
  try {
    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: selectUser(),
    });
    return user;
  } catch {
    return null;
  }
}

export async function toggleUserBan(id: string, banned: boolean) {
  try {
    const user = await prisma.user.update({
      where: { id },
      data: { banned },
      select: selectUser(),
    });
    return user;
  } catch {
    return null;
  }
}
