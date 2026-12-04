import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { CART_COOKIE_NAME, getOrCreateCartSessionToken } from "@/lib/auth";
import { getMaxUploadBytes } from "@/lib/env";
import {
  detectImageFormatFromMagicBytes,
  sanitizeSvgBuffer,
  savePrivateBuffer,
} from "@/lib/storage";
import { inspectUploadedImageBuffer } from "@/lib/dtf";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`upload:${ip}`, 30, 60_000)) {
      return jsonError("Too many uploads. Please wait a minute before retrying.", 429);
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("No artwork file provided.", 400);
    }

    const maxBytes = getMaxUploadBytes();
    if (file.size <= 0 || file.size > maxBytes) {
      return jsonError(
        `File must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
        400
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const detectedFormat = detectImageFormatFromMagicBytes(rawBuffer);
    if (!detectedFormat) {
      return jsonError(
        "Unsupported file format. Upload valid PNG, JPEG, WebP, or SVG artwork.",
        400
      );
    }

    const bufferToStore =
      detectedFormat === "svg" ? sanitizeSvgBuffer(rawBuffer) : rawBuffer;
    const inspection = await inspectUploadedImageBuffer(bufferToStore, detectedFormat);

    const saved = await savePrivateBuffer("uploads", detectedFormat, bufferToStore);
    const { token, isNew } = await getOrCreateCartSessionToken();
    const previewToken = crypto.randomUUID();

    const mimeMap = {
      png: "image/png",
      jpeg: "image/jpeg",
      webp: "image/webp",
      svg: "image/svg+xml",
    } as const;

    const record = await prisma.artworkUpload.create({
      data: {
        sessionToken: token,
        originalFilename: file.name.slice(0, 180),
        storagePath: saved.filename,
        previewToken,
        mimeType: mimeMap[detectedFormat],
        byteSize: bufferToStore.length,
        pixelWidth: inspection.pixelWidth,
        pixelHeight: inspection.pixelHeight,
        hasAlpha: inspection.hasAlpha,
        opaqueBoxSuspected: inspection.opaqueBoxSuspected,
        avgLuminance: inspection.avgLuminance,
      },
    });

    const res = jsonOk(
      {
        uploadId: record.id,
        previewUrl: `/api/uploads/preview/${record.previewToken}`,
        filename: record.originalFilename,
        mimeType: record.mimeType,
        byteSize: record.byteSize,
        pixelWidth: record.pixelWidth,
        pixelHeight: record.pixelHeight,
        hasAlpha: record.hasAlpha,
        opaqueBoxSuspected: record.opaqueBoxSuspected,
        avgLuminance: record.avgLuminance,
      },
      201
    );

    if (isNew) {
      res.cookies.set(CART_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return res;
  } catch (err) {
    return handleApiError(err, "POST /api/uploads/artwork");
  }
}
