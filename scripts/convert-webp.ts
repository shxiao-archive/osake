/**
 * Transcodes any non-WebP cocktail photos (`.jpg` / `.jpeg` / `.png`) under
 * `public/images/cocktails/` to WebP (max height 1400px, quality 80%) per data.md,
 * removes the original raster file after verification, and updates `manifest.json`
 * and `src/data/cocktails-imported.json` if needed.
 *
 * Requires `ffmpeg` on PATH.
 * Usage: pnpm images:webp
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IMG_DIR = path.join(ROOT, "public", "images", "cocktails");
const MANIFEST_PATH = path.join(IMG_DIR, "manifest.json");
const IMPORTED_PATH = path.join(ROOT, "src", "data", "cocktails-imported.json");
const MAX_HEIGHT = 1400;
const QUALITY = 80;

function ensureFfmpeg(): void {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  } catch {
    console.error("[convert-webp] Error: `ffmpeg` is required on PATH.");
    process.exit(1);
  }
}

function transcodeToWebp(srcPath: string, dstPath: string): void {
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      srcPath,
      "-vf",
      `scale=-1:'min(${MAX_HEIGHT},ih)',setsar=1`,
      "-c:v",
      "libwebp",
      "-quality",
      String(QUALITY),
      "-compression_level",
      "6",
      dstPath,
    ],
    { stdio: "pipe" }
  );
  if (!fs.existsSync(dstPath) || fs.statSync(dstPath).size === 0) {
    throw new Error(`ffmpeg produced empty output for ${srcPath}`);
  }
}

function rewriteUrlToWebp(url: string): string {
  if (!url.startsWith("/images/cocktails/")) return url;
  const candidate = url.replace(/\.(jpe?g|png)$/i, ".webp");
  if (candidate === url) return url;
  const diskPath = path.join(ROOT, "public", candidate);
  return fs.existsSync(diskPath) ? candidate : url;
}

function main(): void {
  ensureFfmpeg();

  const files = fs.readdirSync(IMG_DIR).sort();
  const sources = files.filter((f) => /\.(jpe?g|png)$/i.test(f));

  let converted = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const file of sources) {
    const srcPath = path.join(IMG_DIR, file);
    const stem = file.replace(/\.(jpe?g|png)$/i, "");
    const dstPath = path.join(IMG_DIR, `${stem}.webp`);

    const before = fs.statSync(srcPath).size;
    bytesBefore += before;

    if (!fs.existsSync(dstPath)) {
      transcodeToWebp(srcPath, dstPath);
    }
    const after = fs.statSync(dstPath).size;
    bytesAfter += after;

    fs.unlinkSync(srcPath);
    converted++;
    console.log(
      `  ${file} (${(before / 1024).toFixed(1)} KB) -> ${stem}.webp (${(after / 1024).toFixed(1)} KB)`
    );
  }

  // Update manifest.json
  if (fs.existsSync(MANIFEST_PATH)) {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as Record<
      string,
      { url: string; author: string; license: string; source_url?: string }
    >;
    let manifestUpdated = 0;
    for (const entry of Object.values(manifest)) {
      const nextUrl = rewriteUrlToWebp(entry.url);
      if (nextUrl !== entry.url) {
        entry.url = nextUrl;
        manifestUpdated++;
      }
    }
    if (manifestUpdated > 0) {
      fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      console.log(`[convert-webp] Updated ${manifestUpdated} entries in manifest.json.`);
    }
  }

  // Update cocktails-imported.json if any imported entry referenced a non-WebP file
  if (fs.existsSync(IMPORTED_PATH)) {
    const imported = JSON.parse(fs.readFileSync(IMPORTED_PATH, "utf8")) as Array<{
      image?: { url?: string };
    }>;
    let importedUpdated = 0;
    for (const item of imported) {
      if (item.image?.url) {
        const nextUrl = rewriteUrlToWebp(item.image.url);
        if (nextUrl !== item.image.url) {
          item.image.url = nextUrl;
          importedUpdated++;
        }
      }
    }
    if (importedUpdated > 0) {
      fs.writeFileSync(IMPORTED_PATH, `${JSON.stringify(imported, null, 2)}\n`, "utf8");
      console.log(
        `[convert-webp] Updated ${importedUpdated} entries in cocktails-imported.json.`
      );
    }
  }

  console.log(
    `[convert-webp] Done: converted ${converted} images (${(bytesBefore / 1024 / 1024).toFixed(2)} MB -> ${(bytesAfter / 1024 / 1024).toFixed(2)} MB).`
  );
}

main();
