import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, getOrCreateCartSessionToken } from "@/lib/auth";
import { createOrderSchema } from "@/lib/validators";
import {
  buildWhatsAppEnquiryPayload,
  calculateShippingMinor,
  calculateUnitPriceMinor,
  sideHasPrintContent,
} from "@/lib/pricing";
import {
  PRINT_SIDE_JOB_LABEL,
  collectUploadedArtworkIds,
  getAllConfiguredSides,
  hasAnyUploadedArtwork,
} from "@/lib/studio-layers";
import { evaluateSideQuality } from "@/lib/dtf";
import { savePreviewDataUrl } from "@/lib/storage";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";
import { logEvent } from "@/lib/logger";
import { recordOrderInventoryDeductionLog } from "@/lib/inventory-store";
import type { TShirtCustomConfig } from "@/lib/types";

function generateOrderReference(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate()
  ).padStart(2, "0")}`;
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `VYBEX-${ymd}-${suffix}`;
}

function summarizeSide(side?: TShirtCustomConfig["front"] | null): string {
  if (!side) return "Blank";
  const visibleLayers = (side.layers ?? []).filter((l) => l.visible !== false);
  if (visibleLayers.length > 0) {
    return visibleLayers
      .map((l) => {
        if (l.kind === "text") {
          return `Text: "${(l.text ?? "").trim()}"`;
        }
        if (l.uploadId) {
          return `Upload: ${l.uploadFilename || l.name} (${l.widthCm.toFixed(1)}x${l.heightCm.toFixed(1)}cm)`;
        }
        return `${l.name} (${l.widthCm.toFixed(1)}x${l.heightCm.toFixed(1)}cm)`;
      })
      .join(" + ");
  }

  const parts: string[] = [];
  if (side.artwork.sourceType === "library" && side.artwork.designTitle) {
    parts.push(`Library: ${side.artwork.designTitle} (${side.artwork.widthCm.toFixed(1)}x${side.artwork.heightCm.toFixed(1)}cm)`);
  } else if (side.artwork.sourceType === "upload") {
    parts.push(`Custom Upload: ${side.artwork.uploadFilename || "Artwork"} (${side.artwork.widthCm.toFixed(1)}x${side.artwork.heightCm.toFixed(1)}cm)`);
  }
  if (side.text.enabled && side.text.text.trim()) {
    parts.push(`Text: "${side.text.text.trim()}"`);
  }
  return parts.length > 0 ? parts.join(" + ") : "Blank";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`order:${ip}`, 15, 60_000)) {
      return jsonError("Too many order submissions. Please wait briefly.", 429);
    }

    const body = await req.json();
    const parsed = createOrderSchema.parse(body);

    const { token } = await getOrCreateCartSessionToken();
    const [cart, business, production] = await Promise.all([
      prisma.cart.findUnique({
        where: { sessionToken: token },
        include: {
          items: {
            include: {
              product: true,
              variant: { include: { color: true, fit: true, size: true } },
            },
          },
        },
      }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (!cart || cart.items.length === 0) {
      return jsonError("Your cart is empty.", 400);
    }

    const prodSettings = {
      dtfRollWidthCm: production?.dtfRollWidthCm ?? 58,
      rollSafeMarginCm: production?.rollSafeMarginCm ?? 1.5,
      maxSinglePrintHeightCm: production?.maxSinglePrintHeightCm ?? 45,
      targetPrintDpi: production?.targetPrintDpi ?? 300,
      minAcceptableDpi: production?.minAcceptableDpi ?? 150,
      recommendedDpi: production?.recommendedDpi ?? 300,
      mirrorOutputForFilm: production?.mirrorOutputForFilm ?? true,
    };

    const dualFee = business?.dualSidePrintFeeMinor ?? 25000;
    const preparedItems: Array<{
      cartItemId: string;
      productId: string;
      variantId: string;
      productName: string;
      sku: string;
      colorCode: string;
      colorName: string;
      fitCode: string;
      fitName: string;
      sizeCode: string;
      quantity: number;
      unitPriceMinor: number;
      lineTotalMinor: number;
      customConfigJson: string;
      frontPreviewPath: string | null;
      backPreviewPath: string | null;
      hasCustomFront: boolean;
      hasCustomBack: boolean;
      rightsDeclared: boolean;
      rightsDeclaredAt: Date | null;
      frontSummary: string;
      backSummary: string;
      jobs: Array<{
        side: "FRONT" | "BACK" | "LEFT_SLEEVE" | "RIGHT_SLEEVE";
        sourceType: string;
        artworkUploadId: string | null;
        designAssetSlug: string | null;
        physicalWidthCm: number;
        physicalHeightCm: number;
        effectiveDpi: number;
        dpiStatus: string;
        hasAlpha: boolean;
        transparencyWarning: string | null;
        contrastWarning: string | null;
        rightsVerified: boolean;
      }>;
    }> = [];

    for (const item of cart.items) {
      const cfg = JSON.parse(item.customConfigJson) as TShirtCustomConfig;
      const hasUpload = hasAnyUploadedArtwork(cfg);
      if (hasUpload && !cfg.rightsDeclared) {
        return jsonError(
          `Commercial rights declaration is missing for ${item.product.name}.`,
          400
        );
      }

      const unitPriceMinor = calculateUnitPriceMinor({
        basePriceMinor: item.product.basePriceMinor,
        variantOverrideMinor: item.variant.priceOverrideMinor,
        fitDeltaMinor: item.variant.fit.priceDeltaMinor,
        sizeDeltaMinor: item.variant.size.priceDeltaMinor,
        dualSidePrintFeeMinor: dualFee,
        customConfig: cfg,
      });

      const frontPreviewPath = item.frontPreviewDataUrl
        ? await savePreviewDataUrl(item.frontPreviewDataUrl)
        : null;
      const backPreviewPath = item.backPreviewDataUrl
        ? await savePreviewDataUrl(item.backPreviewDataUrl)
        : null;

      const jobs: (typeof preparedItems)[number]["jobs"] = [];
      for (const { side: sideName, config: sideCfg } of getAllConfiguredSides(cfg)) {
        if (!sideHasPrintContent(sideCfg)) continue;
        const qc = evaluateSideQuality({
          side: sideName,
          config: sideCfg,
          garmentIsDark: item.variant.color.isDark,
          settings: prodSettings,
        });

        const visibleLayers = (sideCfg.layers ?? []).filter((l) => l.visible !== false);
        const sideUploadIds = collectUploadedArtworkIds(cfg, sideName);
        const hasLayerArt = visibleLayers.some((l) => l.kind !== "text");
        const hasLayerTxt = visibleLayers.some(
          (l) => l.kind === "text" && Boolean(l.text?.trim())
        );
        const hasArt =
          visibleLayers.length > 0 ? hasLayerArt : sideCfg.artwork.sourceType !== "none";
        const hasTxt =
          visibleLayers.length > 0
            ? hasLayerTxt
            : sideCfg.text.enabled && sideCfg.text.text.trim().length > 0;
        const hasSideUpload =
          sideUploadIds.length > 0 || sideCfg.artwork.sourceType === "upload";

        const sourceType =
          hasArt && hasTxt
            ? "MIXED"
            : hasSideUpload
              ? "CUSTOMER_UPLOAD"
              : hasArt
                ? "DESIGN_LIBRARY"
                : "CUSTOM_TEXT";

        const primaryUploadId = sideUploadIds[0] ?? sideCfg.artwork.uploadId ?? null;
        const primaryDesignSlug =
          visibleLayers.find((l) => l.kind !== "text" && l.designSlug)?.designSlug ??
          sideCfg.artwork.designSlug ??
          null;
        const hasAlpha =
          visibleLayers.length > 0
            ? visibleLayers
                .filter((l) => l.kind !== "text")
                .every((l) => l.hasAlpha !== false)
            : sideCfg.artwork.hasAlpha;

        jobs.push({
          side: PRINT_SIDE_JOB_LABEL[sideName],
          sourceType,
          artworkUploadId: primaryUploadId,
          designAssetSlug: primaryDesignSlug,
          physicalWidthCm: qc.physicalWidthCm,
          physicalHeightCm: qc.physicalHeightCm,
          effectiveDpi: qc.dpi.effectiveDpi,
          dpiStatus: qc.dpi.status,
          hasAlpha,
          transparencyWarning: qc.transparencyWarning,
          contrastWarning: qc.contrastWarning,
          rightsVerified: cfg.rightsDeclared,
        });
      }

      const leftSummary = summarizeSide(cfg.leftSleeve);
      const rightSummary = summarizeSide(cfg.rightSleeve);
      const sleeveExtras = [
        leftSummary !== "Blank" ? `L-Sleeve: ${leftSummary}` : "",
        rightSummary !== "Blank" ? `R-Sleeve: ${rightSummary}` : "",
      ].filter(Boolean);

      preparedItems.push({
        cartItemId: item.id,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.product.name,
        sku: item.variant.sku,
        colorCode: item.variant.color.code,
        colorName: item.variant.color.name,
        fitCode: item.variant.fit.code,
        fitName: item.variant.fit.name,
        sizeCode: item.variant.size.code,
        quantity: item.quantity,
        unitPriceMinor,
        lineTotalMinor: unitPriceMinor * item.quantity,
        customConfigJson: item.customConfigJson,
        frontPreviewPath,
        backPreviewPath,
        hasCustomFront: sideHasPrintContent(cfg.front),
        hasCustomBack: sideHasPrintContent(cfg.back),
        rightsDeclared: item.rightsDeclared,
        rightsDeclaredAt: cfg.rightsDeclaredAt ? new Date(cfg.rightsDeclaredAt) : null,
        frontSummary: summarizeSide(cfg.front),
        backSummary:
          sleeveExtras.length > 0
            ? `${summarizeSide(cfg.back)} | ${sleeveExtras.join(" | ")}`
            : summarizeSide(cfg.back),
        jobs,
      });
    }

    const subtotalMinor = preparedItems.reduce((s, i) => s + i.lineTotalMinor, 0);
    const shippingMinor = calculateShippingMinor({
      subtotalMinor,
      shippingFlatMinor: business?.shippingFlatMinor ?? 9900,
      freeShippingThresholdMinor: business?.freeShippingThresholdMinor ?? 249900,
    });
    const totalMinor = subtotalMinor + shippingMinor;

    const reference = generateOrderReference();
    const wa = buildWhatsAppEnquiryPayload({
      reference,
      brandName: business?.brandName ?? "VYBEX",
      whatsappNumber: business?.whatsappNumber ?? "",
      currencySymbol: business?.currencySymbol ?? "₹",
      currencyCode: business?.currencyCode ?? "INR",
      customerName: parsed.customerName,
      customerPhone: parsed.customerPhone,
      shippingAddress: parsed.shippingAddress,
      city: parsed.city,
      state: parsed.state,
      postalCode: parsed.postalCode,
      customerNotes: parsed.customerNotes,
      items: preparedItems,
      subtotalMinor,
      shippingMinor,
      totalMinor,
    });

    const createdOrder = await prisma.$transaction(async (tx) => {
      // Verify and decrement stock per variant inside the transaction
      const qtyByVariant = new Map<string, { qty: number; label: string }>();
      for (const item of preparedItems) {
        const prev = qtyByVariant.get(item.variantId);
        qtyByVariant.set(item.variantId, {
          qty: (prev?.qty ?? 0) + item.quantity,
          label: `${item.productName} (${item.colorName}, ${item.fitName}, ${item.sizeCode})`,
        });
      }

      const deductedVariants: Array<{
        variantId: string;
        quantity: number;
        afterStockQty: number;
      }> = [];

      for (const [variantId, info] of qtyByVariant) {
        const variant = await tx.productVariant.findUnique({
          where: { id: variantId },
        });
        if (!variant || !variant.inStock || variant.stockQty < info.qty) {
          throw new AuthError(
            `Insufficient stock for ${info.label}. Please reduce quantity and try again.`,
            409
          );
        }
        const remaining = variant.stockQty - info.qty;
        await tx.productVariant.update({
          where: { id: variantId },
          data: {
            stockQty: { decrement: info.qty },
            ...(remaining <= 0 ? { inStock: false } : {}),
          },
        });
        deductedVariants.push({
          variantId,
          quantity: info.qty,
          afterStockQty: remaining,
        });
      }

      const order = await tx.order.create({
        data: {
          reference,
          customerName: parsed.customerName,
          customerPhone: parsed.customerPhone,
          customerEmail: parsed.customerEmail,
          shippingAddress: parsed.shippingAddress,
          city: parsed.city,
          state: parsed.state,
          postalCode: parsed.postalCode,
          country: parsed.country,
          customerNotes: parsed.customerNotes,
          subtotalMinor,
          shippingMinor,
          totalMinor,
          currencyCode: business?.currencyCode ?? "INR",
          status: "RECEIVED",
          paymentStatus: "UNPAID",
          whatsappUrl: wa.whatsappUrl,
          whatsappSummary: wa.summaryText,
          statusHistory: {
            create: {
              status: "RECEIVED",
              note: "Order enquiry submitted via storefront.",
              changedBy: "customer",
            },
          },
        },
      });

      for (const item of preparedItems) {
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            colorCode: item.colorCode,
            colorName: item.colorName,
            fitCode: item.fitCode,
            fitName: item.fitName,
            sizeCode: item.sizeCode,
            quantity: item.quantity,
            unitPriceMinor: item.unitPriceMinor,
            lineTotalMinor: item.lineTotalMinor,
            customConfigJson: item.customConfigJson,
            frontPreviewPath: item.frontPreviewPath,
            backPreviewPath: item.backPreviewPath,
            hasCustomFront: item.hasCustomFront,
            hasCustomBack: item.hasCustomBack,
            rightsDeclared: item.rightsDeclared,
            rightsDeclaredAt: item.rightsDeclaredAt,
          },
        });

        for (const job of item.jobs) {
          await tx.productionJob.create({
            data: {
              orderItemId: orderItem.id,
              side: job.side,
              sourceType: job.sourceType,
              artworkUploadId: job.artworkUploadId,
              designAssetSlug: job.designAssetSlug,
              qcStatus: "PENDING_REVIEW",
              physicalWidthCm: job.physicalWidthCm,
              physicalHeightCm: job.physicalHeightCm,
              effectiveDpi: job.effectiveDpi,
              dpiStatus: job.dpiStatus,
              hasAlpha: job.hasAlpha,
              transparencyWarning: job.transparencyWarning,
              contrastWarning: job.contrastWarning,
              rightsVerified: job.rightsVerified,
              rollWidthSnapshotCm: prodSettings.dtfRollWidthCm,
            },
          });
        }
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return { order, deductedVariants };
    });

    await recordOrderInventoryDeductionLog({
      orderId: createdOrder.order.id,
      orderReference: createdOrder.order.reference,
      entries: createdOrder.deductedVariants,
      actorEmail: parsed.customerEmail || "customer",
    });

    logEvent("info", "order_enquiry_created", {
      orderId: createdOrder.order.id,
      reference: createdOrder.order.reference,
      itemCount: preparedItems.length,
    });

    return jsonOk(
      {
        reference: createdOrder.order.reference,
        status: createdOrder.order.status,
        subtotalMinor: createdOrder.order.subtotalMinor,
        shippingMinor: createdOrder.order.shippingMinor,
        totalMinor: createdOrder.order.totalMinor,
        currencyCode: createdOrder.order.currencyCode,
        currencySymbol: business?.currencySymbol ?? "₹",
        whatsappUrl: wa.whatsappUrl,
        whatsappSummary: wa.summaryText,
        whatsappConfigured: wa.whatsappConfigured,
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/orders");
  }
}
