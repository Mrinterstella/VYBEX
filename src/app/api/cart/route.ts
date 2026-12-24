import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { CART_COOKIE_NAME, getOrCreateCartSessionToken } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError } from "@/lib/http";
import { addToCartSchema, updateCartItemSchema } from "@/lib/validators";
import {
  collectUploadedArtworkIds,
  hasAnyUploadedArtwork,
} from "@/lib/studio-layers";
import {
  calculateShippingMinor,
  calculateUnitPriceMinor,
  sideHasPrintContent,
} from "@/lib/pricing";
import type { TShirtCustomConfig } from "@/lib/types";

async function buildCartResponse(sessionToken: string) {
  const [cart, business] = await Promise.all([
    prisma.cart.findUnique({
      where: { sessionToken },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            product: true,
            variant: {
              include: { color: true, fit: true, size: true },
            },
          },
        },
      },
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  const dualFee = business?.dualSidePrintFeeMinor ?? 25000;
  const items = (cart?.items ?? []).map((item) => {
    const customConfig = JSON.parse(item.customConfigJson) as TShirtCustomConfig;
    const unitPriceMinor = calculateUnitPriceMinor({
      basePriceMinor: item.product.basePriceMinor,
      variantOverrideMinor: item.variant.priceOverrideMinor,
      fitDeltaMinor: item.variant.fit.priceDeltaMinor,
      sizeDeltaMinor: item.variant.size.priceDeltaMinor,
      dualSidePrintFeeMinor: dualFee,
      customConfig,
    });
    return {
      id: item.id,
      productId: item.productId,
      productSlug: item.product.slug,
      productName: item.product.name,
      variantId: item.variantId,
      sku: item.variant.sku,
      colorCode: item.variant.color.code,
      colorName: item.variant.color.name,
      fitCode: item.variant.fit.code,
      fitName: item.variant.fit.name,
      sizeCode: item.variant.size.code,
      quantity: item.quantity,
      unitPriceMinor,
      lineTotalMinor: unitPriceMinor * item.quantity,
      customConfig,
      frontPreviewDataUrl: item.frontPreviewDataUrl,
      backPreviewDataUrl: item.backPreviewDataUrl,
      rightsDeclared: item.rightsDeclared,
    };
  });

  const subtotalMinor = items.reduce((sum, i) => sum + i.lineTotalMinor, 0);
  const shippingMinor = calculateShippingMinor({
    subtotalMinor,
    shippingFlatMinor: business?.shippingFlatMinor ?? 9900,
    freeShippingThresholdMinor: business?.freeShippingThresholdMinor ?? 249900,
  });

  return {
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotalMinor,
    shippingMinor,
    totalMinor: subtotalMinor + shippingMinor,
    currencyCode: business?.currencyCode ?? "INR",
    currencySymbol: business?.currencySymbol ?? "₹",
  };
}

export async function GET() {
  try {
    const { token, isNew } = await getOrCreateCartSessionToken();
    const payload = await buildCartResponse(token);
    const res = jsonOk(payload);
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
    return handleApiError(err, "GET /api/cart");
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = addToCartSchema.parse(body);

    const hasUpload = hasAnyUploadedArtwork(parsed.customConfig);

    if (hasUpload && !parsed.customConfig.rightsDeclared) {
      return jsonError(
        "You must confirm ownership or commercial rights for uploaded artwork before adding to cart.",
        400
      );
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: parsed.variantId },
      include: { product: true },
    });

    if (!variant || variant.productId !== parsed.productId || !variant.product.active) {
      return jsonError("Selected product variant is unavailable.", 404);
    }
    if (!variant.inStock || variant.stockQty < parsed.quantity) {
      return jsonError("Requested quantity exceeds available stock.", 400);
    }

    const { token } = await getOrCreateCartSessionToken();
    const cart = await prisma.cart.upsert({
      where: { sessionToken: token },
      update: {},
      create: { sessionToken: token },
    });

    // Mark upload rights declaration across ALL surfaces and visible layers
    const uploadIds = collectUploadedArtworkIds(parsed.customConfig);

    if (uploadIds.length > 0 && parsed.customConfig.rightsDeclared) {
      await prisma.artworkUpload.updateMany({
        where: { id: { in: uploadIds }, sessionToken: token },
        data: { rightsDeclared: true, rightsDeclaredAt: new Date() },
      });
    }

    const normalizedConfig: TShirtCustomConfig = {
      ...parsed.customConfig,
      rightsDeclaredAt: parsed.customConfig.rightsDeclared
        ? parsed.customConfig.rightsDeclaredAt || new Date().toISOString()
        : null,
    };

    const hasFront = sideHasPrintContent(normalizedConfig.front);
    const hasBack = sideHasPrintContent(normalizedConfig.back);
    const normalizedConfigJson = JSON.stringify(normalizedConfig);

    // Merge duplicate product + variant + identical customization instead of creating redundant rows
    const existingItems = await prisma.cartItem.findMany({
      where: {
        cartId: cart.id,
        productId: variant.productId,
        variantId: variant.id,
      },
    });
    const duplicate = existingItems.find((row) => row.customConfigJson === normalizedConfigJson);

    let savedItemId: string;
    if (duplicate) {
      const nextQty = Math.min(200, duplicate.quantity + parsed.quantity);
      if (variant.stockQty < nextQty) {
        return jsonError("Requested quantity exceeds available stock.", 400);
      }
      const updated = await prisma.cartItem.update({
        where: { id: duplicate.id },
        data: {
          quantity: nextQty,
          frontPreviewDataUrl: hasFront
            ? (parsed.frontPreviewDataUrl ?? duplicate.frontPreviewDataUrl)
            : null,
          backPreviewDataUrl: hasBack
            ? (parsed.backPreviewDataUrl ?? duplicate.backPreviewDataUrl)
            : null,
          rightsDeclared: normalizedConfig.rightsDeclared,
        },
      });
      savedItemId = updated.id;
    } else {
      const createdItem = await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: variant.productId,
          variantId: variant.id,
          quantity: parsed.quantity,
          customConfigJson: normalizedConfigJson,
          frontPreviewDataUrl: hasFront ? (parsed.frontPreviewDataUrl ?? null) : null,
          backPreviewDataUrl: hasBack ? (parsed.backPreviewDataUrl ?? null) : null,
          rightsDeclared: normalizedConfig.rightsDeclared,
        },
      });
      savedItemId = createdItem.id;
    }

    const payload = await buildCartResponse(token);
    const res = jsonOk({ ...payload, createdItemId: savedItemId }, 201);
    res.cookies.set(CART_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return handleApiError(err, "POST /api/cart");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateCartItemSchema.parse(body);
    const { token } = await getOrCreateCartSessionToken();

    const item = await prisma.cartItem.findFirst({
      where: { id: parsed.itemId, cart: { sessionToken: token } },
      include: { variant: true },
    });
    if (!item) {
      return jsonError("Cart item not found.", 404);
    }

    let targetVariantId = item.variantId;
    let targetStock = item.variant.stockQty;

    if (parsed.variantId && parsed.variantId !== item.variantId) {
      const nextVariant = await prisma.productVariant.findUnique({
        where: { id: parsed.variantId },
        include: { product: true },
      });
      if (!nextVariant || nextVariant.productId !== item.productId || !nextVariant.product.active) {
        return jsonError("Selected replacement variant is unavailable.", 404);
      }
      if (!nextVariant.inStock) {
        return jsonError("Replacement variant is currently out of stock.", 400);
      }
      targetVariantId = nextVariant.id;
      targetStock = nextVariant.stockQty;
    }

    if (targetStock < parsed.quantity) {
      return jsonError("Requested quantity exceeds available stock.", 400);
    }

    let configPatch: {
      customConfigJson?: string;
      rightsDeclared?: boolean;
      frontPreviewDataUrl?: string | null;
      backPreviewDataUrl?: string | null;
    } = {};

    if (parsed.customConfig) {
      const hasUpload = hasAnyUploadedArtwork(parsed.customConfig);

      if (hasUpload && !parsed.customConfig.rightsDeclared) {
        return jsonError(
          "You must confirm ownership or commercial rights for uploaded artwork before saving.",
          400
        );
      }

      const uploadIds = collectUploadedArtworkIds(parsed.customConfig);
      if (uploadIds.length > 0 && parsed.customConfig.rightsDeclared) {
        await prisma.artworkUpload.updateMany({
          where: { id: { in: uploadIds }, sessionToken: token },
          data: { rightsDeclared: true, rightsDeclaredAt: new Date() },
        });
      }

      const normalizedConfig: TShirtCustomConfig = {
        ...parsed.customConfig,
        rightsDeclaredAt: parsed.customConfig.rightsDeclared
          ? parsed.customConfig.rightsDeclaredAt || new Date().toISOString()
          : null,
      };
      const hasFront = sideHasPrintContent(normalizedConfig.front);
      const hasBack = sideHasPrintContent(normalizedConfig.back);

      configPatch = {
        customConfigJson: JSON.stringify(normalizedConfig),
        rightsDeclared: normalizedConfig.rightsDeclared,
        ...(parsed.frontPreviewDataUrl !== undefined
          ? { frontPreviewDataUrl: hasFront ? parsed.frontPreviewDataUrl : null }
          : {}),
        ...(parsed.backPreviewDataUrl !== undefined
          ? { backPreviewDataUrl: hasBack ? parsed.backPreviewDataUrl : null }
          : {}),
      };
    }

    await prisma.cartItem.update({
      where: { id: item.id },
      data: {
        quantity: parsed.quantity,
        variantId: targetVariantId,
        ...configPatch,
      },
    });

    const payload = await buildCartResponse(token);
    return jsonOk(payload);
  } catch (err) {
    return handleApiError(err, "PATCH /api/cart");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { token } = await getOrCreateCartSessionToken();
    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("itemId");

    if (itemId) {
      await prisma.cartItem.deleteMany({
        where: { id: itemId, cart: { sessionToken: token } },
      });
    } else {
      await prisma.cartItem.deleteMany({
        where: { cart: { sessionToken: token } },
      });
    }

    const payload = await buildCartResponse(token);
    return jsonOk(payload);
  } catch (err) {
    return handleApiError(err, "DELETE /api/cart");
  }
}
