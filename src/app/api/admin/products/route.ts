import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("updateProduct"),
    productId: z.string().min(1),
    name: z.string().min(2).max(120),
    subtitle: z.string().max(240),
    description: z.string().max(2000),
    fabricGsmLabel: z.string().min(1).max(160),
    cottonCompositionLabel: z.string().min(1).max(160),
    fabricIsPlaceholder: z.boolean(),
    basePriceMinor: z.number().int().min(0),
    priceIsPlaceholder: z.boolean(),
    active: z.boolean(),
    featured: z.boolean(),
  }),
  z.object({
    action: z.literal("createProduct"),
    slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
    name: z.string().min(2).max(120),
    subtitle: z.string().max(240),
    description: z.string().max(2000),
    category: z.string().min(2).max(80),
    fabricGsmLabel: z.string().min(1).max(160),
    cottonCompositionLabel: z.string().min(1).max(160),
    fabricIsPlaceholder: z.boolean(),
    basePriceMinor: z.number().int().min(0),
    priceIsPlaceholder: z.boolean(),
  }),
  z.object({
    action: z.literal("updateVariant"),
    variantId: z.string().min(1),
    priceOverrideMinor: z.number().int().min(0).nullable(),
    stockQty: z.number().int().min(0),
    inStock: z.boolean(),
  }),
  z.object({
    action: z.literal("updateColor"),
    colorId: z.string().min(1),
    name: z.string().min(1).max(60),
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    isDark: z.boolean(),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("createColor"),
    code: z.string().min(2).max(30).regex(/^[a-z0-9-]+$/),
    name: z.string().min(1).max(60),
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    isDark: z.boolean(),
  }),
  z.object({
    action: z.literal("updateFit"),
    fitId: z.string().min(1),
    name: z.string().min(1).max(60),
    description: z.string().max(240),
    priceDeltaMinor: z.number().int().min(-100000).max(500000),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("updateSize"),
    sizeId: z.string().min(1),
    name: z.string().min(1).max(40),
    priceDeltaMinor: z.number().int().min(-100000).max(500000),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("updateMeasurement"),
    measurementId: z.string().min(1),
    chestCm: z.number().positive().max(250),
    lengthCm: z.number().positive().max(250),
    shoulderCm: z.number().positive().max(200),
    sleeveCm: z.number().positive().max(150),
    isPlaceholder: z.boolean(),
    note: z.string().max(240),
  }),
]);

export async function GET() {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const [products, colors, fits, sizes, measurements, business] = await Promise.all([
      prisma.product.findMany({
        orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
        include: {
          variants: {
            include: { color: true, fit: true, size: true },
            orderBy: { sku: "asc" },
          },
        },
      }),
      prisma.garmentColor.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.fitType.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.sizeOption.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.sizeMeasurement.findMany({
        include: { fit: true, size: true },
        orderBy: [{ fit: { sortOrder: "asc" } }, { size: { sortOrder: "asc" } }],
      }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

    return jsonOk({
      products,
      colors,
      fits,
      sizes,
      measurements,
      currencySymbol: business?.currencySymbol ?? "₹",
      currencyCode: business?.currencyCode ?? "INR",
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/products");
  }
}

export async function POST(req: NextRequest) {
  return handleMutation(req);
}

export async function PATCH(req: NextRequest) {
  return handleMutation(req);
}

async function handleMutation(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = actionSchema.parse(body);

    switch (parsed.action) {
      case "updateProduct": {
        const product = await prisma.product.update({
          where: { id: parsed.productId },
          data: {
            name: parsed.name,
            subtitle: parsed.subtitle,
            description: parsed.description,
            fabricGsmLabel: parsed.fabricGsmLabel,
            cottonCompositionLabel: parsed.cottonCompositionLabel,
            fabricIsPlaceholder: parsed.fabricIsPlaceholder,
            basePriceMinor: parsed.basePriceMinor,
            priceIsPlaceholder: parsed.priceIsPlaceholder,
            active: parsed.active,
            featured: parsed.featured,
          },
        });
        await recordAuditLog({
          actorId: admin.sub,
          actorEmail: admin.email,
          action: "PRODUCT_UPDATED",
          entityType: "Product",
          entityId: product.id,
        });
        return jsonOk({ product });
      }
      case "createProduct": {
        const [colors, fits, sizes] = await Promise.all([
          prisma.garmentColor.findMany(),
          prisma.fitType.findMany({ where: { active: true, code: "regular" } }),
          prisma.sizeOption.findMany(),
        ]);
        const product = await prisma.$transaction(async (tx) => {
          const created = await tx.product.create({
            data: {
              slug: parsed.slug,
              name: parsed.name,
              subtitle: parsed.subtitle,
              description: parsed.description,
              category: parsed.category,
              fabricGsmLabel: parsed.fabricGsmLabel,
              cottonCompositionLabel: parsed.cottonCompositionLabel,
              fabricIsPlaceholder: parsed.fabricIsPlaceholder,
              basePriceMinor: parsed.basePriceMinor,
              priceIsPlaceholder: parsed.priceIsPlaceholder,
              active: true,
              customizable: true,
            },
          });
          for (const color of colors) {
            for (const fit of fits) {
              for (const size of sizes) {
                const sku = `${parsed.slug.toUpperCase().slice(0, 10)}-${color.code.toUpperCase()}-${fit.code.slice(0, 3).toUpperCase()}-${size.code}`;
                await tx.productVariant.create({
                  data: {
                    productId: created.id,
                    colorId: color.id,
                    fitId: fit.id,
                    sizeId: size.id,
                    sku,
                    stockQty: 100,
                    inStock: true,
                  },
                });
              }
            }
          }
          return created;
        });
        await recordAuditLog({
          actorId: admin.sub,
          actorEmail: admin.email,
          action: "PRODUCT_CREATED",
          entityType: "Product",
          entityId: product.id,
        });
        return jsonOk({ product }, 201);
      }
      case "updateVariant": {
        const variant = await prisma.productVariant.update({
          where: { id: parsed.variantId },
          data: {
            priceOverrideMinor: parsed.priceOverrideMinor,
            stockQty: parsed.stockQty,
            inStock: parsed.inStock,
          },
        });
        return jsonOk({ variant });
      }
      case "updateColor": {
        const color = await prisma.garmentColor.update({
          where: { id: parsed.colorId },
          data: {
            name: parsed.name,
            hex: parsed.hex,
            isDark: parsed.isDark,
            active: parsed.active,
          },
        });
        return jsonOk({ color });
      }
      case "createColor": {
        const [products, fits, sizes, count] = await Promise.all([
          prisma.product.findMany(),
          prisma.fitType.findMany({ where: { active: true, code: "regular" } }),
          prisma.sizeOption.findMany(),
          prisma.garmentColor.count(),
        ]);
        const color = await prisma.$transaction(async (tx) => {
          const created = await tx.garmentColor.create({
            data: {
              code: parsed.code,
              name: parsed.name,
              hex: parsed.hex,
              isDark: parsed.isDark,
              active: true,
              sortOrder: count + 1,
            },
          });
          for (const product of products) {
            for (const fit of fits) {
              for (const size of sizes) {
                const sku = `${product.slug.toUpperCase().slice(0, 10)}-${created.code.toUpperCase()}-${fit.code.slice(0, 3).toUpperCase()}-${size.code}`;
                await tx.productVariant.create({
                  data: {
                    productId: product.id,
                    colorId: created.id,
                    fitId: fit.id,
                    sizeId: size.id,
                    sku,
                    stockQty: 100,
                    inStock: true,
                  },
                });
              }
            }
          }
          return created;
        });
        return jsonOk({ color }, 201);
      }
      case "updateFit": {
        const fit = await prisma.fitType.update({
          where: { id: parsed.fitId },
          data: {
            name: parsed.name,
            description: parsed.description,
            priceDeltaMinor: parsed.priceDeltaMinor,
            active: parsed.active,
          },
        });
        return jsonOk({ fit });
      }
      case "updateSize": {
        const size = await prisma.sizeOption.update({
          where: { id: parsed.sizeId },
          data: {
            name: parsed.name,
            priceDeltaMinor: parsed.priceDeltaMinor,
            active: parsed.active,
          },
        });
        return jsonOk({ size });
      }
      case "updateMeasurement": {
        const measurement = await prisma.sizeMeasurement.update({
          where: { id: parsed.measurementId },
          data: {
            chestCm: parsed.chestCm,
            lengthCm: parsed.lengthCm,
            shoulderCm: parsed.shoulderCm,
            sleeveCm: parsed.sleeveCm,
            isPlaceholder: parsed.isPlaceholder,
            note: parsed.note,
          },
        });
        return jsonOk({ measurement });
      }
      default:
        return jsonError("Unsupported catalog action.", 400);
    }
  } catch (err) {
    return handleApiError(err, "MUTATE /api/admin/products");
  }
}
