import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listAdminCustomers } from "@/lib/customer-experience-store";
import { handleApiError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") ?? undefined;
    const page = Number(searchParams.get("page") ?? 1) || 1;
    const pageSize = Number(searchParams.get("pageSize") ?? 25) || 25;

    const data = await listAdminCustomers({ search, page, pageSize });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err, "GET /api/admin/customers");
  }
}
