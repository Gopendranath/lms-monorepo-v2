import "dotenv/config";
import { Redis } from "ioredis";
import { Queue, Worker } from "bullmq";
import type { QueueOptions, WorkerOptions, Processor } from "bullmq";

export type {
  QueueOptions,
  WorkerOptions,
  Processor,
  Job,
  JobsOptions,
  Queue,
  Worker,
} from "bullmq";

const redisUrl = new URL(process.env["REDIS_URL"]!);

const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password || undefined,
  maxRetriesPerRequest: null,
};

export function createQueue<
  T = unknown,
  R = unknown,
  N extends string = string,
>(name: string, opts?: Omit<QueueOptions, "connection">) {
  return new Queue<T, R, N>(name, { connection, ...opts });
}

export function createWorker<
  T = unknown,
  R = unknown,
  N extends string = string,
>(
  name: string,
  processor: Processor<T, R, N>,
  opts?: Omit<WorkerOptions, "connection">,
) {
  return new Worker<T, R, N>(name, processor, { connection, ...opts });
}

export async function connect(logger?: {
  info(msg: string): void;
  error(msg: string): void;
}) {
  const log = logger ?? console;
  const probe = new Redis(process.env["REDIS_URL"]!, {
    lazyConnect: true,
    maxRetriesPerRequest: 0,
    connectTimeout: 5000,
  });
  try {
    await probe.connect();
    await probe.ping();
    log.info("Queue (Redis) connected successfully");
  } catch (err) {
    const msg = (err as Error).message || "connection refused";
    log.error(`Queue connection failed (${msg})`);
    throw err;
  } finally {
    probe.disconnect();
  }
}
