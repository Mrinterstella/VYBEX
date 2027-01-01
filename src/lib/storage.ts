import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export type PrivateBucket = "uploads" | "production" | "previews" | "studio-assets";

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

const DANGEROUS_SVG_TAGS = [
  "script",
  "foreignObject",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "audio",
  "video",
  "canvas",
  "link",
  "meta",
  "base",
  "animate",
  "animateTransform",
  "animateMotion",
  "animateColor",
  "set",
  "mpath",
  "feImage",
  "handler",
  "listener",
];

function isSafeSvgHref(rawValue: string): boolean {
  const val = rawValue.trim().toLowerCase();
  if (!val) return false;
  if (val.startsWith("#")) return /^#[a-z0-9_.:-]+$/i.test(val);
  if (/^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=\s]+$/i.test(val)) return true;
  return false;
}

function sanitizeSvgCssUrls(css: string): string {
  return css
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/behavior\s*:[^;"]*;?/gi, "")
    .replace(/(?:javascript|vbscript)\s*:/gi, "blocked:")
    .replace(/url\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _q: string, target: string) => {
      return /^#[a-z0-9_.:-]+$/i.test(target.trim()) ? full : "none";
    });
}

export function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  let svg = buffer.toString("utf8").replace(/\u0000/g, "");

  // Strip XML comments, DOCTYPE/ENTITY declarations (prevents XXE / entity expansion), and unsafe PIs
  svg = svg.replace(/<!--[\s\S]*?-->/g, "");
  svg = svg.replace(/<!DOCTYPE[\s\S]*?(?:\[[\s\S]*?\])?\s*>/gi, "");
  svg = svg.replace(/<!ENTITY[\s\S]*?>/gi, "");
  svg = svg.replace(/<\?(?!xml\s)[\s\S]*?\?>/gi, "");

  // Iteratively strip dangerous tags (including namespace prefixes like svg:script) until stable
  const tagAlt = DANGEROUS_SVG_TAGS.join("|");
  const pairedRe = new RegExp(
    `<(?:[a-z0-9_-]+:)?(?:${tagAlt})\\b[^>]*>[\\s\\S]*?<\\/(?:[a-z0-9_-]+:)?(?:${tagAlt})\\s*>`,
    "gi"
  );
  const selfClosingOrOpenRe = new RegExp(
    `<(?:[a-z0-9_-]+:)?(?:${tagAlt})\\b[^>]*\\/?>`,
    "gi"
  );

  for (let pass = 0; pass < 5; pass++) {
    const prev = svg;
    svg = svg.replace(pairedRe, "");
    svg = svg.replace(selfClosingOrOpenRe, "");
    if (svg === prev) break;
  }

  // Sanitize inline <style> blocks
  svg = svg.replace(
    /(<(?:[a-z0-9_-]+:)?style\b[^>]*>)([\s\S]*?)(<\/(?:[a-z0-9_-]+:)?style\s*>)/gi,
    (_m, open: string, css: string, close: string) =>
      `${open}${sanitizeSvgCssUrls(css)}${close}`
  );

  // Strip event handler attributes (on*), formaction, and dangerous URI/CSS attribute values
  svg = svg.replace(
    /\s+(?:on[a-z0-9_-]+|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ""
  );
  svg = svg.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (_m, d1?: string, d2?: string, d3?: string) => {
      const value = d1 ?? d2 ?? d3 ?? "";
      return isSafeSvgHref(value) ? ` href="${value.replace(/"/g, "&quot;")}"` : "";
    }
  );
  svg = svg.replace(
    /\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (_m, d1?: string, d2?: string) => {
      const value = d1 ?? d2 ?? "";
      return ` style="${sanitizeSvgCssUrls(value).replace(/"/g, "&quot;")}"`;
    }
  );
  // Neutralize external url(...) inside presentation attributes (fill, stroke, filter, clip-path, mask)
  svg = svg.replace(/url\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _q: string, target: string) => {
    return /^#[a-z0-9_.:-]+$/i.test(target.trim()) ? full : "none";
  });
  svg = svg.replace(/(?:javascript|vbscript)\s*:/gi, "blocked:");

  if (!/<(?:[a-z0-9_-]+:)?svg\b/i.test(svg)) {
    return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', "utf8");
  }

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
