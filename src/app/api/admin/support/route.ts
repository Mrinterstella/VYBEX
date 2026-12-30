import { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  listAdminSupportRequests,
  updateAdminSupportRequest,
} from "@/lib/customer-experience-store";
import { adminSupportUpdateSchema } from "@/lib/validators";
import { handleApiError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? "ALL";
    const topic = searchParams.get("topic") ?? "ALL";
    const search = searchParams.get("search") ?? undefined;

    const tickets = await listAdminSupportRequests({ status, topic, search });
    return jsonOk({ tickets });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/support");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = adminSupportUpdateSchema.parse(body);

    const updated = await updateAdminSupportRequest({
      enquiryId: parsed.enquiryId,
      status: parsed.status,
      adminNotes: parsed.adminNotes,
      resolutionNote: parsed.resolutionNote,
      adminId: admin.sub,
      adminEmail: admin.email,
    });

    return jsonOk({ ticket: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/support");
  }
}
