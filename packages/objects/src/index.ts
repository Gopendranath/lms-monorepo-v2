import "dotenv/config";
import { S3Client } from "@aws-sdk/client-s3";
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

export { bucket as r2Bucket, authorizationToken as r2AuthToken, getSignedUrl };
