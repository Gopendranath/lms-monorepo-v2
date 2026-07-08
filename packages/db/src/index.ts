import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

const connectionString = `${process.env.DATABASE_URL}`;

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

export async function connect(logger?: {
  info(msg: string): void;
  error(msg: string): void;
}) {
  const log = logger ?? console;
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    log.info("Database connected successfully");
  } catch (err) {
    const code = (err as Record<string, unknown>).code ?? "UNKNOWN";
    log.error(`Failed to connect to database (${code})`);
    throw err;
  }
}

export { prisma };
