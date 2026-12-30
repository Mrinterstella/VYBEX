import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { loadBusinessIntelligenceReport } from "@/lib/analytics-store";
import {
  biBulkQuotesToCsv,
  biFinancialToCsv,
  biOrdersSummaryToCsv,
  biProductsToCsv,
} from "@/lib/analytics";
import { handleApiError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN", "PRODUCTION_MANAGER"]);
    const { searchParams } = new URL(req.url);
    const preset = searchParams.get("range");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const granularity = searchParams.get("granularity");
    const search = searchParams.get("search");
    const exportType = searchParams.get("export");

    const report = await loadBusinessIntelligenceReport({
      preset,
      from,
      to,
      granularity,
      search,
    });

    if (exportType) {
      let csv = "";
      let filename = "vybex-bi-report.csv";
      switch (exportType) {
        case "orders":
          csv = biOrdersSummaryToCsv(report);
          filename = "vybex-bi-orders-summary.csv";
          break;
        case "products":
          csv = biProductsToCsv(report);
          filename = "vybex-bi-products.csv";
          break;
        case "financial":
          csv = biFinancialToCsv(report);
          filename = "vybex-bi-financial.csv";
          break;
        case "quotes":
          csv = biBulkQuotesToCsv(report);
          filename = "vybex-bi-bulk-quotes.csv";
          break;
        default:
          csv = biOrdersSummaryToCsv(report);
          break;
      }
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonOk({ report });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/analytics");
  }
}
