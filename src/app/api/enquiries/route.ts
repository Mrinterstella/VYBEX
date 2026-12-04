import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { enquirySchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";
import { logEvent } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`enquiry:${ip}`, 15, 60_000)) {
      return jsonError("Too many requests. Please try again shortly.", 429);
    }

    const body = await req.json();
    const parsed = enquirySchema.parse(body);

    const enquiry = await prisma.customerEnquiry.create({
      data: {
        type: parsed.type,
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone,
        companyName: parsed.companyName ?? "",
        estimatedQty: parsed.estimatedQty ?? null,
        message: parsed.message,
        status: "NEW",
      },
    });

    logEvent("info", "customer_enquiry_submitted", {
      enquiryId: enquiry.id,
      type: enquiry.type,
    });

    return jsonOk(
      {
        id: enquiry.id,
        type: enquiry.type,
        status: enquiry.status,
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/enquiries");
  }
}
