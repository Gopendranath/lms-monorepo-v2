import "dotenv/config";
import { S3Client, HeadBucketCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const accountId = process.env["R2_ACCOUNT_ID"];
const endpoint =
  process.env["R2_S3_CLIENT_URL"] ||
  `https://${accountId}.r2.cloudflarestorage.com`;
const accessKeyId = process.env["R2_ACCESS_KEY_ID"]!;
const secretAccessKey = process.env["R2_SECRET_ACCESS_KEY"]!;
const bucket = process.env["R2_BUCKET"]!;
const authorizationToken = process.env["R2_AUTHORIZATION_TOKEN"];

export const r2 = new S3Client({
  region: "auto",
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
  forcePathStyle: true,
});

export async function connect(logger?: {
  info(msg: string): void;
  error(msg: string): void;
}) {
  const log = logger ?? console;
  try {
    await r2.send(new HeadBucketCommand({ Bucket: bucket }));
    log.info(`R2 storage connected successfully (bucket: ${bucket})`);
  } catch (err) {
    const name = (err as { name?: string }).name ?? "Error";
    log.error(`Failed to connect to R2 storage (${name})`);
    throw err;
  }
}

export { bucket as r2Bucket, authorizationToken as r2AuthToken, getSignedUrl };
