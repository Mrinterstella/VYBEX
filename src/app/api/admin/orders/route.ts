import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonOk } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();
    const status = searchParams.get("status")?.trim();
    const customOnly = searchParams.get("customOnly") === "1";

    const [orders, business] = await Promise.all([
      prisma.order.findMany({
        where: {
          ...(status && status !== "ALL" ? { status } : {}),
          ...(q
            ? {
                OR: [
                  { reference: { contains: q } },
                  { customerName: { contains: q } },
                  { customerPhone: { contains: q } },
                  { customerEmail: { contains: q } },
                  { city: { contains: q } },
                ],
              }
            : {}),
          ...(customOnly
            ? {
                items: {
                  some: {
                    OR: [{ hasCustomFront: true }, { hasCustomBack: true }],
                  },
                },
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            include: {
              productionJobs: true,
            },
          },
        },
      }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

    return jsonOk({
      orders,
      currencyCode: business?.currencyCode ?? "INR",
      currencySymbol: business?.currencySymbol ?? "₹",
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/orders");
  }
}
