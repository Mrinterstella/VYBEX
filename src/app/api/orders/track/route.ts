import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { jsonOk, jsonError, handleApiError, checkRateLimit, getClientIp } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`track:${ip}`, 20, 10 * 60_000)) {
      return jsonError("Too many lookups. Please wait a few minutes.", 429);
    }

    const { searchParams } = new URL(req.url);
    const reference = searchParams.get("reference")?.trim().toUpperCase();
    const phoneLast4 = (searchParams.get("phone") ?? "").replace(/\D/g, "").slice(-4);
    if (!reference || phoneLast4.length < 4) {
      return jsonError("Order reference and the last 4 digits of your phone number are required.", 400);
    }

    const order = await prisma.order.findUnique({
      where: { reference },
      include: {
        items: {
          include: {
            productionJobs: {
              select: {
                side: true,
                qcStatus: true,
                physicalWidthCm: true,
                physicalHeightCm: true,
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    // Same message for "not found" and "phone mismatch" so references cannot be probed.
    const orderPhoneDigits = order?.customerPhone.replace(/\D/g, "") ?? "";
    if (!order || !orderPhoneDigits.endsWith(phoneLast4)) {
      return jsonError("No order found matching those details.", 404);
    }

    const business = await prisma.businessSetting.findUnique({
      where: { id: "default" },
    });

    return jsonOk({
      reference: order.reference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      customerFirstName: order.customerName.split(" ")[0] || "Customer",
      destination: `${order.city}, ${order.state}`,
      subtotalMinor: order.subtotalMinor,
      shippingMinor: order.shippingMinor,
      totalMinor: order.totalMinor,
      currencyCode: order.currencyCode,
      currencySymbol: business?.currencySymbol ?? "₹",
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      whatsappUrl: order.whatsappUrl,
      items: order.items.map((item) => ({
        id: item.id,
        productName: item.productName,
        colorName: item.colorName,
        fitName: item.fitName,
        sizeCode: item.sizeCode,
        quantity: item.quantity,
        lineTotalMinor: item.lineTotalMinor,
        hasCustomFront: item.hasCustomFront,
        hasCustomBack: item.hasCustomBack,
        productionJobs: item.productionJobs,
      })),
      statusHistory: order.statusHistory.map((h) => ({
        status: h.status,
        note: h.note,
        createdAt: h.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/orders/track");
  }
}
