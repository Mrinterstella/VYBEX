import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";
import { adminEnquiryPatchSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/logger";

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type")?.trim();
    const status = searchParams.get("status")?.trim();

    const enquiries = await prisma.customerEnquiry.findMany({
      where: {
        ...(type && type !== "ALL" ? { type } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonOk({ enquiries });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/enquiries");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const body = await req.json();
    const parsed = adminEnquiryPatchSchema.parse(body);

    const existing = await prisma.customerEnquiry.findUnique({
      where: { id: parsed.enquiryId },
    });
    if (!existing) {
      return jsonError("Enquiry not found.", 404);
    }

    const updated = await prisma.customerEnquiry.update({
      where: { id: parsed.enquiryId },
      data: {
        status: parsed.status,
        ...(parsed.adminNotes !== undefined ? { adminNotes: parsed.adminNotes } : {}),
      },
    });

    await recordAuditLog({
      actorId: admin.sub,
      actorEmail: admin.email,
      action: "ENQUIRY_UPDATED",
      entityType: "CustomerEnquiry",
      entityId: parsed.enquiryId,
      details: { status: parsed.status },
    });

    return jsonOk({ enquiry: updated });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/enquiries");
  }
}
