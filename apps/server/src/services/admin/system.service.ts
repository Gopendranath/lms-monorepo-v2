import { prisma } from "@lms/db";
import { redis } from "@lms/redis";

const defaultSettings: Record<string, string> = {
  platformName: "LMS Platform",
  supportEmail: "support@lms.com",
  maintenanceMode: "false",
  defaultUserRole: "user",
  maxUploadSize: "104857600",
  allowedFileTypes: '["pdf","jpg","png","mp4","webm"]',
  sessionTimeout: "3600",
  registrationEnabled: "true",
  emailVerificationRequired: "false",
  analyticsEnabled: "true",
};

async function getSettingsMap(): Promise<Record<string, string>> {
  const rows = await prisma.systemSetting.findMany();
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return { ...defaultSettings, ...map };
}

export async function getSettings() {
  const map = await getSettingsMap();

  return {
    platformName: map.platformName ?? "LMS Platform",
    supportEmail: map.supportEmail ?? "support@lms.com",
    maintenanceMode: (map.maintenanceMode ?? "false") === "true",
    defaultUserRole: map.defaultUserRole ?? "user",
    maxUploadSize: Number(map.maxUploadSize ?? "104857600"),
    allowedFileTypes: JSON.parse(
      map.allowedFileTypes ?? '["pdf","jpg","png","mp4","webm"]',
    ),
    sessionTimeout: Number(map.sessionTimeout ?? "3600"),
    registrationEnabled: (map.registrationEnabled ?? "true") === "true",
    emailVerificationRequired:
      (map.emailVerificationRequired ?? "false") === "true",
    analyticsEnabled: (map.analyticsEnabled ?? "true") === "true",
  };
}

export async function updateSettings(data: Record<string, unknown>) {
  for (const [key, value] of Object.entries(data)) {
    const stringValue =
      typeof value === "object" ? JSON.stringify(value) : String(value);
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value: stringValue },
      create: { key, value: stringValue },
    });
  }
  return getSettings();
}

export async function getLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 50;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.action) where.action = params.action as string;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { timestamp: "desc" },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total, page, limit };
}

export async function getHealth() {
  const dbOk = await prisma
    .$queryRawUnsafe("SELECT 1")
    .then(() => true)
    .catch(() => false);

  const redisOk = await redis
    .ping()
    .then(() => true)
    .catch(() => false);

  return {
    database: dbOk ? "healthy" : "unhealthy",
    redis: redisOk ? "healthy" : "unhealthy",
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  };
}
