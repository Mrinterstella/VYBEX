import crypto from "node:crypto";
import sharp from "sharp";
import { requireAdminSession } from "@/lib/auth";
import { checkRateLimit, handleApiError, jsonError, jsonOk } from "@/lib/http";
import {
  detectImageFormatFromMagicBytes,
  sanitizeSvgBuffer,
  savePrivateBuffer,
} from "@/lib/storage";
import { sanitizePlainText, type StudioAssetRecord } from "@/lib/website-studio";
import {
  listStudioAssets,
  recordStudioAsset,
} from "@/lib/website-studio-store";

const MAX_STUDIO_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_MAP: Record<"png" | "jpeg" | "webp" | "svg", string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const assets = await listStudioAssets();
    return jsonOk({ assets });
  } catch (err) {
    return handleApiError(err, "admin_website_studio_assets_get");
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    if (!checkRateLimit(`studio_asset_upload:${session.sub}`, 25, 60_000)) {
      return jsonError("Upload rate limit reached. Please try again shortly.", 429);
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("Please select an image file to upload.", 400);
    }
    if (file.size <= 0) {
      return jsonError("Uploaded file is empty.", 400);
    }
    if (file.size > MAX_STUDIO_ASSET_BYTES) {
      return jsonError("Studio assets must be 5 MB or smaller.", 400);
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageFormatFromMagicBytes(rawBuffer);
    if (!detected) {
      return jsonError(
        "Unsupported file format. Only valid PNG, JPEG, WebP, or SVG images are accepted.",
        400
      );
    }

    let finalBuffer: Buffer = rawBuffer;
    let width: number | null = null;
    let height: number | null = null;

    if (detected === "svg") {
      finalBuffer = sanitizeSvgBuffer(rawBuffer);
    } else {
      try {
        const meta = await sharp(rawBuffer).metadata();
        width = meta.width ?? null;
        height = meta.height ?? null;
        if (!width || !height || width <= 0 || height <= 0) {
          return jsonError("Image dimensions could not be verified.", 400);
        }
      } catch {
        return jsonError("Corrupted or unreadable image file.", 400);
      }
    }

    const saved = await savePrivateBuffer(
      "studio-assets",
      detected === "jpeg" ? "jpg" : detected,
      finalBuffer
    );

    const altRaw = formData.get("altText");
    const folderRaw = formData.get("folder");
    const focalRaw = formData.get("focalPoint");
    const focalPoint: "center" | "top" | "bottom" =
      focalRaw === "top" || focalRaw === "bottom" ? focalRaw : "center";

    const now = new Date().toISOString();
    const asset: StudioAssetRecord = {
      id: `wsa_${crypto.randomBytes(8).toString("hex")}`,
      filename: saved.filename,
      originalName: sanitizePlainText(file.name, 120) || `asset.${detected}`,
      mimeType: MIME_MAP[detected],
      sizeBytes: finalBuffer.length,
      width,
      height,
      altText: sanitizePlainText(altRaw, 200),
      folder: sanitizePlainText(folderRaw, 60) || "general",
      focalPoint,
      uploadedBy: session.email,
      createdAt: now,
      updatedAt: now,
    };

    await recordStudioAsset(asset, session.sub, session.email);
    return jsonOk({ asset }, 201);
  } catch (err) {
    return handleApiError(err, "admin_website_studio_assets_post");
  }
}
