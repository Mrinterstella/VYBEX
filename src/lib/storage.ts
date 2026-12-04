import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export type PrivateBucket = "uploads" | "production" | "previews";

export function getPrivateStorageRoot(): string {
  const configured = process.env.PRIVATE_STORAGE_DIR || "./storage/private";
  return path.resolve(process.cwd(), configured);
}

export function resolveSafePrivatePath(
  bucket: PrivateBucket,
  relativeFilename: string
): string {
  const bucketDir = path.resolve(getPrivateStorageRoot(), bucket);
  const cleanName = relativeFilename.replace(/\\/g, "/");
  const resolved = path.resolve(bucketDir, cleanName);
  if (!resolved.startsWith(bucketDir + path.sep) && resolved !== bucketDir) {
    throw new Error("Path traversal detected in private storage access");
  }
  return resolved;
}

export async function ensureBucketDir(bucket: PrivateBucket): Promise<string> {
  const dir = path.resolve(getPrivateStorageRoot(), bucket);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export type DetectedImageFormat = "png" | "jpeg" | "webp" | "svg";

export function detectImageFormatFromMagicBytes(
  buffer: Buffer
): DetectedImageFormat | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  // SVG: XML or <svg tag in UTF-8 header
  const headText = buffer.subarray(0, Math.min(buffer.length, 1024)).toString("utf8").trim();
  if (
    headText.startsWith("<svg") ||
    (headText.startsWith("<?xml") && headText.includes("<svg"))
  ) {
    return "svg";
  }

  return null;
}

export function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  let svg = buffer.toString("utf8");
  // Strip script elements, foreignObject, and inline event handlers
  svg = svg.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  svg = svg.replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "");
  svg = svg.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  svg = svg.replace(/javascript\s*:/gi, "blocked:");
  return Buffer.from(svg, "utf8");
}

export async function savePrivateBuffer(
  bucket: PrivateBucket,
  extension: string,
  buffer: Buffer
): Promise<{ filename: string; absolutePath: string }> {
  await ensureBucketDir(bucket);
  const safeExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const filename = `${crypto.randomUUID()}.${safeExt}`;
  const absolutePath = resolveSafePrivatePath(bucket, filename);
  await fs.writeFile(absolutePath, buffer);
  return { filename, absolutePath };
}

export async function savePreviewDataUrl(
  dataUrl: string
): Promise<string | null> {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const [, ext, b64] = match;
  const buf = Buffer.from(b64, "base64");
  if (buf.length > 5 * 1024 * 1024) return null;
  const saved = await savePrivateBuffer("previews", ext, buf);
  return saved.filename;
}

export async function readPrivateBuffer(
  bucket: PrivateBucket,
  filename: string
): Promise<Buffer> {
  const abs = resolveSafePrivatePath(bucket, filename);
  return fs.readFile(abs);
}
