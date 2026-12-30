import { NextRequest } from "next/server";
import { getCustomerSession } from "@/lib/customer-auth";
import {
  getCustomerProfile,
  updateCustomerProfile,
} from "@/lib/customer-experience-store";
import { isValidAvatarInput } from "@/lib/customer-experience";
import { customerProfileUpdateSchema } from "@/lib/validators";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Authentication required.", 401);
    }
    const profile = await getCustomerProfile(session.sub);
    if (!profile) {
      return jsonError("Account not found.", 404);
    }
    return jsonOk({ profile });
  } catch (err) {
    return handleApiError(err, "GET /api/customer/profile");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getCustomerSession();
    if (!session) {
      return jsonError("Authentication required.", 401);
    }
    const body = await req.json();
    const parsed = customerProfileUpdateSchema.parse(body);

    if (parsed.avatarUrl !== undefined && !isValidAvatarInput(parsed.avatarUrl)) {
      return jsonError(
        "Invalid avatar image. Upload a PNG, JPEG, or WebP image (under ~320 KB) or use an https:// image URL.",
        400
      );
    }

    const profile = await updateCustomerProfile(session.sub, parsed);
    return jsonOk({ profile });
  } catch (err) {
    return handleApiError(err, "PATCH /api/customer/profile");
  }
}
