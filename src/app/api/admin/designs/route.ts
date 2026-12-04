import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { detectImageFormatFromMagicBytes, sanitizeSvgBuffer } from "@/lib/storage";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

const patchDesignSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).max(120).optional(),
  category: z.string().min(2).max(60).optional(),
  description: z.string().max(400).optional(),
  defaultWidthCm: z.number().min(2).max(100).optional(),
  defaultHeightCm: z.number().min(2).max(120).optional(),
  recommendedOn: z.enum(["both", "black", "white"]).optional(),
  active: z.boolean().optional(),
  featured: z.boolean().optional(),
});

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const designs = await prisma.designAsset.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return jsonOk({ designs });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/designs");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const formData = await req.formData();

    const title = String(formData.get("title") || "").trim();
    const category = String(formData.get("category") || "Typography").trim();
    const description = String(formData.get("description") || "").trim();
    const defaultWidthCm = Number(formData.get("defaultWidthCm") || 22);
    const defaultHeightCm = Number(formData.get("defaultHeightCm") || 22);
    const recommendedOn = String(formData.get("recommendedOn") || "both");
    const tags = String(formData.get("tags") || "").trim();
    const featured = formData.get("featured") === "true";
    const file = formData.get("file");

    if (title.length < 2 || !(file instanceof File)) {
      return jsonError("Design title and artwork file are required.", 400);
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const fmt = detectImageFormatFromMagicBytes(rawBuffer);
    if (!fmt) {
      return jsonError("Invalid artwork file. Use SVG, PNG, JPEG, or WebP.", 400);
    }

    const bufferToWrite = fmt === "svg" ? sanitizeSvgBuffer(rawBuffer) : rawBuffer;
    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
    const slug = `${slugBase || "design"}-${crypto.randomBytes(2).toString("hex")}`;
    const filename = `${slug}.${fmt}`;

    const publicDesignsDir = path.resolve(process.cwd(), "public", "designs");
    await fs.mkdir(publicDesignsDir, { recursive: true });
    await fs.writeFile(path.join(publicDesignsDir, filename), bufferToWrite);

    const mimeMap = {
      png: "image/png",
      jpeg: "image/jpeg",
      webp: "image/webp",
      svg: "image/svg+xml",
    } as const;

    const design = await prisma.designAsset.create({
      data: {
        slug,
        title,
        category,
        description,
        filePath: `/designs/${filename}`,
        mimeType: mimeMap[fmt],
        defaultWidthCm: Number.isFinite(defaultWidthCm) ? defaultWidthCm : 22,
        defaultHeightCm: Number.isFinite(defaultHeightCm) ? defaultHeightCm : 22,
        recommendedOn: ["both", "black", "white"].includes(recommendedOn)
          ? recommendedOn
          : "both",
        tags,
        featured,
        active: true,
      },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "DESIGN_UPLOADED",
      entityType: "DesignAsset",
      entityId: design.id,
      details: { slug: design.slug },
    });

    return jsonOk({ design }, 201);
  } catch (err) {
    return handleApiError(err, "POST /api/admin/designs");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = patchDesignSchema.parse(body);

    const { id, ...updates } = parsed;
    const design = await prisma.designAsset.update({
      where: { id },
      data: updates,
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "DESIGN_UPDATED",
      entityType: "DesignAsset",
      entityId: id,
    });

    return jsonOk({ design });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/designs");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return jsonError("Design ID is required.", 400);
    }
    const design = await prisma.designAsset.update({
      where: { id },
      data: { active: false },
    });
    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "DESIGN_ARCHIVED",
      entityType: "DesignAsset",
      entityId: id,
    });
    return jsonOk({ design });
  } catch (err) {
    return handleApiError(err, "DELETE /api/admin/designs");
  }
}
