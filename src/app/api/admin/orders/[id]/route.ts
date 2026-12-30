import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminOrderPatchSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";
import { releaseOrderInventoryOnCancel } from "@/lib/inventory-store";
import { isAllowedOrderTransition } from "@/lib/constants";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { id } = await context.params;

    const [order, business] = await Promise.all([
      prisma.order.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              productionJobs: {
                include: { artworkUpload: true },
              },
            },
          },
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (!order) {
      return jsonError("Order not found.", 404);
    }

    return jsonOk({
      order,
      currencyCode: business?.currencyCode ?? "INR",
      currencySymbol: business?.currencySymbol ?? "₹",
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/orders/[id]");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminOrderPatchSchema.parse(body);

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) {
      return jsonError("Order not found.", 404);
    }

    if (parsed.status && !isAllowedOrderTransition(existing.status, parsed.status)) {
      return jsonError(
        `Cannot move an order from ${existing.status} to ${parsed.status}.`,
        409
      );
    }

    const subtotalMinor = parsed.subtotalMinor ?? existing.subtotalMinor;
    const shippingMinor = parsed.shippingMinor ?? existing.shippingMinor;
    const totalMinor = subtotalMinor + shippingMinor;

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id },
        data: {
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.paymentStatus ? { paymentStatus: parsed.paymentStatus } : {}),
          ...(parsed.adminNotes !== undefined ? { adminNotes: parsed.adminNotes } : {}),
          subtotalMinor,
          shippingMinor,
          totalMinor,
        },
        include: {
          items: { include: { productionJobs: { include: { artworkUpload: true } } } },
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      });

      if (parsed.status && parsed.status !== existing.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            status: parsed.status,
            note: parsed.statusNote || `Status updated from ${existing.status} to ${parsed.status}`,
            changedBy: admin.email,
          },
        });
      }

      return order;
    });

    let restockedUnits = 0;
    if (parsed.status === "CANCELLED" && existing.status !== "CANCELLED") {
      restockedUnits = await releaseOrderInventoryOnCancel({
        orderId: existing.id,
        orderReference: existing.reference,
        items: existing.items.map((item) => ({
          sku: item.sku,
          quantity: item.quantity,
        })),
        actorId: admin.sub,
        actorEmail: admin.email,
      });
    }

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "ORDER_UPDATED",
      entityType: "Order",
      entityId: id,
      details: { ...parsed, ...(restockedUnits > 0 ? { restockedUnits } : {}) },
    });

    const refreshed = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { productionJobs: { include: { artworkUpload: true } } } },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    return jsonOk({ order: refreshed ?? updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/orders/[id]");
  }
}
