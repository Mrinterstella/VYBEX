import { NextRequest } from "next/server";
import { getCustomerSession } from "@/lib/customer-auth";
import {
  createSupportRequest,
  listCustomerSupportRequests,
} from "@/lib/customer-experience-store";
import { supportRequestCreateSchema } from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Sign in to view your support request history.", 401);
    }
    const tickets = await listCustomerSupportRequests(session.sub);
    return jsonOk({ tickets });
  } catch (err) {
    return handleApiError(err, "GET /api/support");
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`support:${ip}`, 10, 60_000)) {
      return jsonError("Too many support requests. Please wait a minute.", 429);
    }

    const session = await getCustomerSession();
    const body = await req.json();
    const parsed = supportRequestCreateSchema.parse(body);

    const ticket = await createSupportRequest({
      customerId: session?.sub ?? null,
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      topic: parsed.topic,
      orderReference: parsed.orderReference ?? null,
      message: parsed.message,
    });

    return jsonOk(
      {
        ticket,
        deliveryNotice:
          "Your support request has been logged in our studio queue. Automatic email/WhatsApp delivery is not yet configured; please keep your ticket code for reference.",
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/support");
  }
}
