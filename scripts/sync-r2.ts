/**
 * Incrementally uploads `public/images/cocktails/*.webp` (and other image files)
 * to Cloudflare R2 using the S3-compatible API.
 *
 * Keys preserve `/images/cocktails/<file>` (i.e. `images/cocktails/<file>`) so
 * setting `NEXT_PUBLIC_IMAGE_BASE_URL=https://img.example.com` resolves seamlessly.
 *
 * Usage:
 *   pnpm images:sync-r2              # incremental upload (skips matching MD5 ETag)
 *   pnpm images:sync-r2 --dry-run    # preview pending uploads (works even before keys are set)
 *   pnpm images:sync-r2 --force      # re-upload every local image
 *   pnpm images:sync-r2 --prune      # delete remote cocktail images missing locally
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const ROOT = process.cwd();
const LOCAL_DIR = path.join(ROOT, "public", "images", "cocktails");
const KEY_BASE = "images/cocktails";
const IMAGE_EXT_RE = /\.(webp|jpe?g|png|avif)$/i;

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".avif": "image/avif",
};

function loadDotEnvFiles(): void {
  for (const filename of [".env", ".env.local"]) {
    const filePath = path.join(ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

function parseArgs(argv: string[]): {
  dryRun: boolean;
  force: boolean;
  prune: boolean;
  concurrency: number;
} {
  let dryRun = false;
  let force = false;
  let prune = false;
  let concurrency = 8;

  for (const arg of argv) {
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--force") force = true;
    else if (arg === "--prune") prune = true;
    else if (arg.startsWith("--concurrency=")) {
      const n = Number(arg.slice("--concurrency=".length));
      if (Number.isFinite(n) && n >= 1 && n <= 32) concurrency = Math.floor(n);
    }
  }

  return { dryRun, force, prune, concurrency };
}

function md5Hex(buf: Buffer): string {
  return crypto.createHash("md5").update(buf).digest("hex");
}

async function listRemoteObjects(
  client: S3Client,
  bucket: string,
  prefix: string
): Promise<Map<string, string>> {
  const remote = new Map<string, string>();
  let token: string | undefined;

  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
      })
    );
    for (const obj of res.Contents ?? []) {
      if (!obj.Key) continue;
      const etag = (obj.ETag ?? "").replace(/"/g, "").toLowerCase();
      remote.set(obj.Key, etag);
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);

  return remote;
}

async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

async function main(): Promise<void> {
  loadDotEnvFiles();
  const opts = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(LOCAL_DIR)) {
    console.error(`[sync-r2] Missing local directory: ${LOCAL_DIR}`);
    process.exit(1);
  }

  const keyPrefix = (process.env.R2_KEY_PREFIX ?? "").trim().replace(/^\/+|\/+$/g, "");
  const fullPrefix = keyPrefix ? `${keyPrefix}/${KEY_BASE}/` : `${KEY_BASE}/`;

  const localFiles = fs
    .readdirSync(LOCAL_DIR)
    .filter((f) => IMAGE_EXT_RE.test(f))
    .sort()
    .map((file) => {
      const fullPath = path.join(LOCAL_DIR, file);
      const body = fs.readFileSync(fullPath);
      const ext = path.extname(file).toLowerCase();
      return {
        file,
        key: `${fullPrefix}${file}`,
        body,
        md5: md5Hex(body),
        contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
      };
    });

  const totalMB = (
    localFiles.reduce((sum, f) => sum + f.body.length, 0) /
    1024 /
    1024
  ).toFixed(2);
  console.log(
    `[sync-r2] Found ${localFiles.length} local images (${totalMB} MB) under ${LOCAL_DIR}`
  );

  const accountId = (process.env.R2_ACCOUNT_ID ?? "").trim();
  const endpoint =
    (process.env.R2_ENDPOINT ?? "").trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID ?? "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY ?? "").trim();
  const bucket = (process.env.R2_BUCKET ?? "").trim();

  const missingVars = [
    !endpoint ? "R2_ACCOUNT_ID (or R2_ENDPOINT)" : null,
    !accessKeyId ? "R2_ACCESS_KEY_ID" : null,
    !secretAccessKey ? "R2_SECRET_ACCESS_KEY" : null,
    !bucket ? "R2_BUCKET" : null,
  ].filter(Boolean) as string[];

  if (missingVars.length > 0) {
    if (opts.dryRun) {
      console.log(
        `[sync-r2] Dry-run preview (credentials not set: ${missingVars.join(", ")}).`
      );
      console.log(
        `[sync-r2] Would upload ${localFiles.length} objects to prefix "${fullPrefix}" (e.g. ${localFiles[0]?.key ?? ""}).`
      );
      return;
    }
    console.error(
      `[sync-r2] Missing required environment variables: ${missingVars.join(", ")}\n` +
        "Please fill them in `.env` (see `.env.example`) and re-run `pnpm images:sync-r2`."
    );
    process.exit(1);
  }

  const client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });

  const remoteMap = await listRemoteObjects(client, bucket, fullPrefix);
  console.log(`[sync-r2] Found ${remoteMap.size} existing objects in r2://${bucket}/${fullPrefix}`);

  const toUpload = opts.force
    ? localFiles
    : localFiles.filter((f) => remoteMap.get(f.key) !== f.md5);
  const skipped = localFiles.length - toUpload.length;

  const localKeySet = new Set(localFiles.map((f) => f.key));
  const staleKeys = opts.prune
    ? Array.from(remoteMap.keys()).filter((k) => !localKeySet.has(k))
    : [];

  if (opts.dryRun) {
    console.log(
      `[sync-r2] Dry-run: ${toUpload.length} to upload, ${skipped} unchanged` +
        (opts.prune ? `, ${staleKeys.length} stale to delete` : "")
    );
    return;
  }

  let uploaded = 0;
  await runPool(toUpload, opts.concurrency, async (item) => {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: item.key,
        Body: item.body,
        ContentType: item.contentType,
        CacheControl: "public, max-age=604800, stale-while-revalidate=2592000",
      })
    );
    uploaded++;
    if (uploaded % 50 === 0 || uploaded === toUpload.length) {
      console.log(`[sync-r2] Uploaded ${uploaded}/${toUpload.length}...`);
    }
  });

  let deleted = 0;
  if (staleKeys.length > 0) {
    for (let i = 0; i < staleKeys.length; i += 1000) {
      const batch = staleKeys.slice(i, i + 1000);
      await client.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: batch.map((Key) => ({ Key })) },
        })
      );
      deleted += batch.length;
    }
  }

  console.log(
    `[sync-r2] Complete: ${uploaded} uploaded, ${skipped} unchanged, ${deleted} pruned.`
  );

  const publicBase = (
    process.env.NEXT_PUBLIC_IMAGE_BASE_URL ||
    process.env.IMAGE_BASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (publicBase && localFiles[0]) {
    const sampleUrl = `${publicBase}/${localFiles[0].key}`;
    try {
      const probe = await fetch(sampleUrl, {
        method: "HEAD",
        signal: AbortSignal.timeout(5000),
      });
      if (probe.ok) {
        console.log(`[sync-r2] Public CDN check OK (${probe.status}): ${sampleUrl}`);
      } else {
        console.warn(
          `[sync-r2] Warning: Public CDN check returned HTTP ${probe.status} for ${sampleUrl}. Verify your R2 public domain / custom domain settings.`
        );
      }
    } catch (err) {
      console.warn(
        `[sync-r2] Warning: Could not reach ${sampleUrl} (${(err as Error).message}).`
      );
    }
  } else {
    console.log(
      "[sync-r2] Tip: Set NEXT_PUBLIC_IMAGE_BASE_URL in `.env` (e.g. https://img.yourdomain.com) so the app serves images from R2."
    );
  }
}

main().catch((err) => {
  console.error("[sync-r2] Failed:", err);
  process.exit(1);
});
