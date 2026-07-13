import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { connect as connectDb } from "@lms/db";
import { connect as connectRedis } from "@lms/redis";
import { connect as connectR2 } from "@lms/object";
import { connect as connectStripe } from "@lms/stripe";
import { emailWorker, emailQueue } from "./workers/email.js";
import { videoWorker, videoQueue } from "./workers/video.js";
import { startCloudflareQueueConsumer } from "./workers/cloudflare-queue-consumer.js";
import app from "./app.js";

const results = await Promise.allSettled([
  connectDb(logger),
  connectRedis(logger),
  connectR2(logger),
  connectStripe(logger),
]);

const failures = results.filter((r) => r.status === "rejected");
if (failures.length > 0) {
  logger.error(`${failures.length} service connection(s) failed. Exiting.`);
  process.exit(1);
}

await Promise.all([emailWorker.waitUntilReady(), videoWorker.waitUntilReady()]);
logger.info("workers ready");

const stopCfConsumer = startCloudflareQueueConsumer();

const server = app.listen(env.PORT, () => {
  const addr = server.address();
  const host =
    typeof addr === "string"
      ? addr
      : addr?.address === "::"
        ? "[::1]"
        : (addr?.address ?? "localhost");
  const url = `http://${host}:${env.PORT}`;
  logger.info(`server started at \x1b[92m\x1b[4m${url}\x1b[0m`);
});

const shutdown = async (signal: string) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  stopCfConsumer();
  await Promise.all([emailWorker.close(), videoWorker.close()]);
  await Promise.all([emailQueue.close(), videoQueue.close()]);
  server.close(() => {
    logger.info("HTTP server closed.");
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
