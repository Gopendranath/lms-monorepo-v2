import "dotenv/config";
import {
  S3Client,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NotFound,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const accountId = process.env["R2_ACCOUNT_ID"];
const endpoint =
  process.env["R2_S3_CLIENT_URL"] ||
  `https://${accountId}.r2.cloudflarestorage.com`;
const accessKeyId = process.env["R2_ACCESS_KEY_ID"]!;
const secretAccessKey = process.env["R2_SECRET_ACCESS_KEY"]!;
const bucket = process.env["R2_BUCKET"]!;
const authorizationToken = process.env["R2_AUTHORIZATION_TOKEN"];

const cdnBucket = process.env["R2_CDN_BUCKET"] || "";
const cdnAccessKeyId = process.env["R2_CDN_ACCESS_KEY_ID"] || "";
const cdnSecretAccessKey = process.env["R2_CDN_SECRET_ACCESS_KEY"] || "";
const cdnEndpoint = process.env["R2_CDN_ENDPOINT"] || "";

const publicBaseUrl =
  process.env["R2_PUBLIC_BASE_URL"] ||
  process.env["R2_S3_CLIENT_URL"] ||
  `https://${bucket}.${(process.env["R2_ACCOUNT_DOMAIN"] ?? "r2.dev").replace(/^\./, "")}`;

if (!process.env["R2_PUBLIC_BASE_URL"]) {
  // Not fatal: uploads still work. The returned publicUrl just won't be
  // browser-servable until a CDN/custom domain is configured.
  console.warn(
    "[r2] R2_PUBLIC_BASE_URL not set — publicUrl values will point at the S3 API endpoint and won't be browser-servable. Set R2_PUBLIC_BASE_URL when you wire your CDN.",
  );
}

export const r2 = new S3Client({
  region: "auto",
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
  forcePathStyle: true,
  requestHandler: {
    // Bulk HLS replication fans out thousands of GetObject+PutObject
    // calls in parallel; the SDK default of 50 sockets/host starves
    // under that load and the worker logs the
    // ``@smithy/node-http-handler:WARN - socket usage at capacity``
    // warning. 500 sockets/host is well under R2's per-connection
    // limit and keeps the HLS fan-out fast without backpressure.
    maxSockets: 500,
  },
});

const cdnClient =
  cdnBucket && cdnAccessKeyId && cdnSecretAccessKey && cdnEndpoint
    ? new S3Client({
        region: "auto",
        endpoint: cdnEndpoint,
        credentials: {
          accessKeyId: cdnAccessKeyId,
          secretAccessKey: cdnSecretAccessKey,
        },
        forcePathStyle: true,
        requestHandler: { maxSockets: 500 },
      })
    : null;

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

export function publicUrlFor(key: string): string {
  return `${publicBaseUrl.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}`;
}

function cdnBase(): string {
  return publicBaseUrl.replace(/\/+$/, "");
}

function isCdnUrl(value: string): boolean {
  return value.startsWith(`${cdnBase()}/`);
}

function keyFromStorageProxyUrl(
  value: string,
  proxyBase?: string,
): string | null {
  if (!proxyBase) return null;
  const base = proxyBase.replace(/\/+$/, "");
  if (!value.startsWith(`${base}/`)) return null;
  return decodeURIComponent(value.slice(base.length + 1));
}

/**
 * Normalize any stored R2 object reference to the public CDN URL.
 *
 * Accepts:
 *  - a raw object key (e.g. ``videos/source/abc.mp4``)
 *  - an existing CDN URL (returned unchanged)
 *  - a legacy storage-proxy URL (rewritten to the CDN URL for the same key)
 *  - ``null`` / ``undefined`` / empty string (returned as ``null``)
 *
 * Use this whenever a URL is about to be persisted to the database so the
 * player always reads from the edge CDN, not the server proxy.
 */
export function cdnUrlFor(
  value: string | null | undefined,
  proxyBaseUrl?: string,
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (isCdnUrl(trimmed)) return trimmed;
  const proxyKey = keyFromStorageProxyUrl(trimmed, proxyBaseUrl);
  if (proxyKey) return publicUrlFor(proxyKey);
  return publicUrlFor(trimmed.replace(/^\/+/, ""));
}

const UPLOAD_KEY_TTL_SECONDS = 60 * 60;
const READ_KEY_TTL_SECONDS = 60 * 5;

export type PresignResult = {
  key: string;
  uploadUrl: string;
  publicUrl: string;
  expiresIn: number;
};

export async function presignGet(
  key: string,
  ttlSeconds: number = READ_KEY_TTL_SECONDS,
): Promise<string> {
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  return getSignedUrl(r2, command, { expiresIn: ttlSeconds });
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(-200);
}

function buildKey(prefix: string, filename: string): string {
  const safe = sanitizeFilename(filename);
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix.replace(/\/+$/, "")}/${stamp}-${random}-${safe}`;
}

export async function presignPut(
  prefix: string,
  filename: string,
  contentType: string,
): Promise<PresignResult> {
  const key = buildKey(prefix, filename);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(r2, command, {
    expiresIn: UPLOAD_KEY_TTL_SECONDS,
  });
  return {
    key,
    uploadUrl,
    publicUrl: publicUrlFor(key),
    expiresIn: UPLOAD_KEY_TTL_SECONDS,
  };
}

export async function presignMultipartCreate(
  prefix: string,
  filename: string,
  contentType: string,
): Promise<{
  key: string;
  uploadId: string;
  publicUrl: string;
}> {
  const key = buildKey(prefix, filename);
  const out = await r2.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    }),
  );
  return {
    key,
    uploadId: out.UploadId!,
    publicUrl: publicUrlFor(key),
  };
}

export async function presignMultipartParts(
  key: string,
  uploadId: string,
  partNumbers: number[],
): Promise<{ partNumber: number; url: string }[]> {
  return Promise.all(
    partNumbers.map(async (partNumber) => {
      const cmd = new UploadPartCommand({
        Bucket: bucket,
        Key: key,
        UploadId: uploadId,
        PartNumber: partNumber,
      });
      const url = await getSignedUrl(r2, cmd, {
        expiresIn: UPLOAD_KEY_TTL_SECONDS,
      });
      return { partNumber, url };
    }),
  );
}

export async function presignMultipartComplete(
  key: string,
  uploadId: string,
  parts: { ETag: string; PartNumber: number }[],
) {
  const sorted = [...parts].sort((a, b) => a.PartNumber - b.PartNumber);
  await r2.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: { Parts: sorted },
    }),
  );
  return { publicUrl: publicUrlFor(key) };
}

/**
 * Lazy / on-access replication. Returns the public CDN URL, copying the
 * object from the private bucket into the CDN bucket on first access.
 * Subsequent calls hit the CDN HEAD and skip the copy.
 */
export async function ensureCdnObject(key: string): Promise<{
  publicUrl: string;
  replicated: boolean;
}> {
  if (!cdnBucket || cdnBucket === bucket) {
    return { publicUrl: publicUrlFor(key), replicated: false };
  }
  if (!cdnClient) {
    if (!cdnAccessKeyId || !cdnSecretAccessKey || !cdnEndpoint) {
      throw new Error(
        `CDN bucket ${cdnBucket} configured but R2_CDN_* credentials/endpoint missing`,
      );
    }
    throw new Error(`CDN client not initialized for bucket ${cdnBucket}`);
  }
  const exists = await cdnObjectExists(key);
  if (exists) {
    return { publicUrl: publicUrlFor(key), replicated: false };
  }
  await copyPrivateToCdn(key);
  return { publicUrl: publicUrlFor(key), replicated: true };
}

/**
 * Eagerly replicate every object under ``prefix`` from the private bucket
 * to the CDN bucket. Returns the public URL prefix (key prefix prepended
 * to the public base URL) and a per-key outcome list.
 *
 * Used by the video worker after Modal finishes, so that the playlist URL
 * stored in the DB can point directly at the CDN (no storage proxy hop
 * and no lazy-fill on first play). The HLS segment URLs inside the master
 * m3u8 are relative, so once the whole tree is on the CDN the player
 * resolves them against the same public base URL.
 */
export async function ensureCdnPrefix(
  prefix: string,
  options: { maxObjects?: number } = {},
): Promise<{
  publicUrlPrefix: string;
  replicated: string[];
  alreadyOnCdn: string[];
  failed: string[];
}> {
  const normalized = prefix.endsWith("/") ? prefix : `${prefix}/`;
  const publicUrlPrefix = publicUrlFor(normalized).replace(/\/+$/, "/");
  const maxObjects = options.maxObjects ?? 10_000;
  const result: {
    publicUrlPrefix: string;
    replicated: string[];
    alreadyOnCdn: string[];
    failed: string[];
  } = { publicUrlPrefix, replicated: [], alreadyOnCdn: [], failed: [] };

  if (!cdnBucket || cdnBucket === bucket) {
    return result;
  }
  if (!cdnClient) {
    throw new Error(`CDN client not initialized for bucket ${cdnBucket}`);
  }

  // Enumerate keys in private bucket.
  const privateKeys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const out = await r2.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: normalized,
        ContinuationToken: continuationToken,
      }),
    );
    for (const obj of out.Contents ?? []) {
      if (obj.Key) privateKeys.push(obj.Key);
      if (privateKeys.length > maxObjects) {
        throw new Error(
          `prefix ${normalized} contains more than ${maxObjects} objects; refusing to bulk-replicate`,
        );
      }
    }
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined;
  } while (continuationToken);

  if (privateKeys.length === 0) {
    return result;
  }

  // Replicate in parallel.
  const tasks = privateKeys.map(async (key) => {
    try {
      const exists = await cdnObjectExists(key);
      if (exists) {
        result.alreadyOnCdn.push(key);
        return;
      }
      await copyPrivateToCdn(key);
      result.replicated.push(key);
    } catch (err) {
      console.warn(`[r2] failed to replicate ${key} to CDN:`, err);
      result.failed.push(key);
    }
  });
  await Promise.all(tasks);
  return result;
}

async function cdnObjectExists(key: string): Promise<boolean> {
  try {
    await cdnClient!.send(
      new HeadObjectCommand({ Bucket: cdnBucket, Key: key }),
    );
    return true;
  } catch (err) {
    if (
      err instanceof NotFound ||
      (err as { name?: string }).name === "NotFound"
    ) {
      return false;
    }
    const status = (err as { $metadata?: { httpStatusCode?: number } })
      ?.$metadata?.httpStatusCode;
    if (status === 404) return false;
    throw err;
  }
}

async function copyPrivateToCdn(key: string): Promise<void> {
  try {
    const obj = await r2.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    if (!obj.Body) {
      throw new Error(`Object ${key} not found in private bucket ${bucket}`);
    }
    const body =
      obj.Body instanceof Buffer
        ? obj.Body
        : await obj.Body.transformToByteArray();
    await cdnClient!.send(
      new PutObjectCommand({
        Bucket: cdnBucket,
        Key: key,
        Body: body,
        ContentType: obj.ContentType,
      }),
    );
  } catch (err) {
    console.warn(
      `[r2] failed to replicate ${key} to CDN bucket ${cdnBucket}:`,
      err,
    );
    throw err;
  }
}

export async function abortMultipart(key: string, uploadId: string) {
  await r2.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      UploadId: uploadId,
    }),
  );
}

export async function deleteObject(key: string) {
  await r2.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/**
 * Check whether an object exists in the private bucket. Returns ``false``
 * for 404 / NoSuchKey, ``true`` for any 2xx, rethrows on other errors
 * (network, 5xx, auth).
 *
 * Used by the video worker as a pre-flight check before dispatching a
 * long-running Modal transcode: if the source upload was interrupted
 * (browser closed, server crash mid-multipart) the R2 object simply
 * does not exist, and there is no point spinning up a Modal container
 * that will fail with ``NoSuchKey`` after 1 s of startup. Callers that
 * want a clear user-facing error should ``throw new Error(...)`` after
 * a ``false`` return — BullMQ will then mark the job failed permanently
 * via ``UnrecoverableError``.
 */
export async function objectExists(key: string): Promise<boolean> {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err) {
    if (err instanceof NotFound) return false;
    const name = (err as { name?: string }).name;
    if (name === "NotFound") return false;
    const status = (err as { $metadata?: { httpStatusCode?: number } })
      ?.$metadata?.httpStatusCode;
    if (status === 404) return false;
    throw err;
  }
}

/**
 * Deletes an object from the private bucket and, if it exists there, from
 * the public CDN bucket as well. Private delete is the source of truth;
 * CDN delete failure is reported but never blocks the private delete.
 */
export async function deleteObjectFromBoth(key: string): Promise<{
  privateDeleted: boolean;
  cdnDeleted: boolean;
  cdnSkipped: boolean;
}> {
  await r2.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  if (!cdnClient || !cdnBucket || cdnBucket === bucket) {
    return { privateDeleted: true, cdnDeleted: false, cdnSkipped: true };
  }
  const exists = await cdnObjectExists(key);
  if (!exists) {
    return { privateDeleted: true, cdnDeleted: false, cdnSkipped: true };
  }
  try {
    await cdnClient.send(
      new DeleteObjectCommand({ Bucket: cdnBucket, Key: key }),
    );
    return { privateDeleted: true, cdnDeleted: true, cdnSkipped: false };
  } catch (err) {
    console.warn(
      `[r2] failed to delete ${key} from CDN bucket ${cdnBucket}:`,
      err,
    );
    return { privateDeleted: true, cdnDeleted: false, cdnSkipped: false };
  }
}

/**
 * Extract the R2 object key from a full URL (public or presigned). Returns
 * null if the input is empty or not a parseable URL with a path.
 *
 * The presigned PUT/POST URL emitted by `getSignedUrl` is path-style when
 * the client is configured with `forcePathStyle: true`, so its pathname is
 * `/{bucket}/{key}`. We strip a leading `/{bucket}/` so the result is the
 * raw key, regardless of whether the caller stored the presigned URL or the
 * clean public URL in their database.
 */
export function keyFromUrl(
  url: string,
  bucketName: string = bucket,
): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    let key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
    if (bucketName) {
      const prefix = `${bucketName}/`;
      if (key.startsWith(prefix)) key = key.slice(prefix.length);
    }
    return key || null;
  } catch {
    return null;
  }
}

/**
 * Best-effort batch delete. De-duplicates input, runs deletes in parallel,
 * and reports per-key outcomes. Never throws — use this from cleanup paths
 * that must not block the primary operation.
 */
export async function deleteObjects(
  keys: Array<string | null | undefined>,
): Promise<{ deleted: string[]; failed: string[] }> {
  const unique = [
    ...new Set(
      keys.filter((k): k is string => typeof k === "string" && k.length > 0),
    ),
  ];
  if (unique.length === 0) return { deleted: [], failed: [] };
  const results = await Promise.allSettled(unique.map((k) => deleteObject(k)));
  const deleted: string[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    const key = unique[i];
    if (!key) return;
    if (r.status === "fulfilled") deleted.push(key);
    else failed.push(key);
  });
  return { deleted, failed };
}

/**
 * Best-effort batch delete across both the private bucket and the public
 * CDN bucket. Per key: DELETE on private, then DELETE on CDN (no HEAD —
 * R2 treats DeleteObject on a missing key as a no-op). Used by content
 * cleanup paths that need to remove every reachable copy.
 */
export async function deleteObjectsFromBoth(
  keys: Array<string | null | undefined>,
): Promise<{ deleted: string[]; failed: string[] }> {
  const unique = [
    ...new Set(
      keys.filter((k): k is string => typeof k === "string" && k.length > 0),
    ),
  ];
  if (unique.length === 0) return { deleted: [], failed: [] };
  const tasks = unique.flatMap((key) => {
    const ops: Promise<unknown>[] = [
      r2.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })),
    ];
    if (cdnClient && cdnBucket && cdnBucket !== bucket) {
      ops.push(
        cdnClient
          .send(new DeleteObjectCommand({ Bucket: cdnBucket, Key: key }))
          .catch((err) => {
            console.warn(
              `[r2] failed to delete ${key} from CDN bucket ${cdnBucket}:`,
              err,
            );
          }),
      );
    }
    return ops;
  });
  const results = await Promise.allSettled(tasks);
  const deleted: string[] = [];
  const failed: string[] = [];
  unique.forEach((key) => {
    const privateResult = results.shift();
    if (privateResult?.status === "fulfilled") {
      deleted.push(key);
    } else {
      failed.push(key);
    }
    results.shift();
  });
  return { deleted, failed };
}

/**
 * List every key under ``prefix`` in the private bucket and delete them
 * (private + best-effort CDN). Used by cleanup paths for content types
 * that write a directory tree (HLS master + variants + segments) where
 * only one entry — the master file — is tracked in the database.
 *
 * The prefix is normalized to end with a ``/``. The list is paged via
 * ``ListObjectsV2``'s continuation token; the delete uses S3's batch
 * ``DeleteObjects`` (up to 1000 keys per request). A safety cap
 * (``maxObjects``) refuses to enumerate absurdly large prefixes; the
 * default of 50 000 is well above what any single piece of content
 * produces (a 60 min 4K HLS encode is ~2 500 .ts segments).
 *
 * Returns per-key outcomes across both buckets combined. CDN failures
 * are logged but never throw.
 */
export async function deletePrefixFromBoth(
  prefix: string,
  options: { maxObjects?: number } = {},
): Promise<{ deleted: string[]; failed: string[] }> {
  const normalized = prefix.endsWith("/") ? prefix : `${prefix}/`;
  const maxObjects = options.maxObjects ?? 50_000;

  // 1. Enumerate keys in private bucket (source of truth).
  const privateKeys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const out = await r2.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: normalized,
        ContinuationToken: continuationToken,
      }),
    );
    for (const obj of out.Contents ?? []) {
      if (obj.Key) privateKeys.push(obj.Key);
    }
    if (privateKeys.length > maxObjects) {
      throw new Error(
        `prefix ${normalized} contains more than ${maxObjects} objects; refusing to bulk-delete (raise maxObjects or run in smaller batches)`,
      );
    }
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined;
  } while (continuationToken);

  if (privateKeys.length === 0) {
    return { deleted: [], failed: [] };
  }

  // 2. Delete in private bucket using batch DeleteObjects (1000/request).
  const BATCH = 1000;
  const privateDeleted: string[] = [];
  const privateFailed: string[] = [];
  for (let i = 0; i < privateKeys.length; i += BATCH) {
    const chunk = privateKeys.slice(i, i + BATCH);
    try {
      const res = await r2.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })) },
        }),
      );
      for (const obj of res.Deleted ?? []) {
        if (obj.Key) privateDeleted.push(obj.Key);
      }
      for (const obj of res.Errors ?? []) {
        if (obj.Key) privateFailed.push(obj.Key);
      }
    } catch (err) {
      console.warn(`[r2] batch delete threw for prefix ${normalized}:`, err);
      privateFailed.push(...chunk);
    }
  }

  // 3. Best-effort delete in CDN bucket. CDN is a lazy-replicated subset
  //    of the private bucket, so we delete the same keys we listed
  //    privately; R2 treats a missing key as a no-op so we don't need to
  //    list the CDN bucket separately.
  const cdnDeleted: string[] = [];
  const cdnFailed: string[] = [];
  if (cdnClient && cdnBucket && cdnBucket !== bucket) {
    for (let i = 0; i < privateKeys.length; i += BATCH) {
      const chunk = privateKeys.slice(i, i + BATCH);
      try {
        const res = await cdnClient.send(
          new DeleteObjectsCommand({
            Bucket: cdnBucket,
            Delete: { Objects: chunk.map((Key) => ({ Key })) },
          }),
        );
        for (const obj of res.Deleted ?? []) {
          if (obj.Key) cdnDeleted.push(obj.Key);
        }
        for (const obj of res.Errors ?? []) {
          if (obj.Key) cdnFailed.push(obj.Key);
        }
      } catch (err) {
        console.warn(
          `[r2] CDN batch delete threw for prefix ${normalized}:`,
          err,
        );
        cdnFailed.push(...chunk);
      }
    }
  }

  return {
    deleted: [...new Set([...privateDeleted, ...cdnDeleted])],
    failed: [...new Set([...privateFailed, ...cdnFailed])],
  };
}
