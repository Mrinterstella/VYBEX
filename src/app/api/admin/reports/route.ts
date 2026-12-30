import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonOk } from "@/lib/http";
import { ORDER_STATUSES } from "@/lib/constants";

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");

    const [orders, enquiries, jobs, prodSetting, businessSetting] = await Promise.all([
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.customerEnquiry.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.productionJob.findMany(),
      prisma.productionSetting.findUnique({ where: { id: "default" } }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

    if (format === "csv") {
      const headers = [
        "Reference",
        "Date",
        "City",
        "Status",
        "PaymentStatus",
        "ItemsCount",
        "TotalMinor",
        "Currency",
      ];
      const rows = orders.map((o) =>
        [
          o.reference,
          o.createdAt.toISOString(),
          o.city,
          o.status,
          o.paymentStatus,
          o.items.reduce((s, i) => s + i.quantity, 0),
          o.totalMinor,
          o.currencyCode,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      const csv = [headers.join(","), ...rows].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="vybex-orders-report.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const statusCounts: Record<string, number> = {};
    for (const s of ORDER_STATUSES) statusCounts[s] = 0;

    let totalRevenueMinor = 0;
    let confirmedPaidRevenueMinor = 0;
    let totalUnits = 0;
    const byColor: Record<string, number> = {};
    const byFit: Record<string, number> = {};
    const bySize: Record<string, number> = {};

    for (const order of orders) {
      statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
      if (order.status === "CANCELLED") continue;
      totalRevenueMinor += order.totalMinor;
      if (order.paymentStatus === "PAID") {
        confirmedPaidRevenueMinor += order.totalMinor;
      }
      for (const item of order.items) {
        totalUnits += item.quantity;
        byColor[item.colorName] = (byColor[item.colorName] ?? 0) + item.quantity;
        byFit[item.fitName] = (byFit[item.fitName] ?? 0) + item.quantity;
        bySize[item.sizeCode] = (bySize[item.sizeCode] ?? 0) + item.quantity;
      }
    }

    const blankCost = prodSetting?.blankGarmentCostMinor ?? 35000;
    const dtfCostPerSqCm = prodSetting?.dtfCostPerSqCmMinor ?? 15;
    const totalPrintAreaSqCm = jobs.reduce(
      (sum, j) => sum + j.physicalWidthCm * j.physicalHeightCm,
      0
    );
    const estimatedProductionCostMinor =
      totalUnits * blankCost + Math.round(totalPrintAreaSqCm * dtfCostPerSqCm);

    return jsonOk({
      summary: {
        totalOrders: orders.length,
        totalUnits,
        totalRevenueMinor,
        confirmedPaidRevenueMinor,
        estimatedProductionCostMinor,
        estimatedGrossMarginMinor: totalRevenueMinor - estimatedProductionCostMinor,
        totalEnquiries: enquiries.length,
        openEnquiries: enquiries.filter((e) => e.status === "NEW" || e.status === "IN_REVIEW").length,
        pendingQcJobs: jobs.filter((j) => j.qcStatus === "PENDING_REVIEW").length,
        totalPrintAreaSqCm: Math.round(totalPrintAreaSqCm),
        costsArePlaceholder: prodSetting?.settingsArePlaceholder ?? true,
        currencyCode: businessSetting?.currencyCode ?? "INR",
        currencySymbol: businessSetting?.currencySymbol ?? "₹",
      },
      statusCounts,
      breakdowns: { byColor, byFit, bySize },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/reports");
  }
}
