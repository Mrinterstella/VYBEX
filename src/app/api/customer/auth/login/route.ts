import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import {
  mergeGuestClosetToCustomer,
  setCustomerSessionCookie,
} from "@/lib/customer-auth";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";
import { customerLoginSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust-login:${ip}`, 25, 15 * 60 * 1000)) {
      return jsonError("Too many sign-in attempts. Please wait a few minutes.", 429);
    }

    const body = await req.json();
    const parsed = customerLoginSchema.parse(body);
    const normalizedEmail = parsed.email.toLowerCase();

    const customer = await prisma.customer.findUnique({
      where: { email: normalizedEmail },
    });
    if (!customer || !customer.active) {
      return jsonError("Invalid email or password.", 401);
    }

    const ok = await verifyPassword(parsed.password, customer.passwordHash);
    if (!ok) {
      return jsonError("Invalid email or password.", 401);
    }

    await prisma.customer.update({
      where: { id: customer.id },
      data: { lastLoginAt: new Date() },
    });

    await setCustomerSessionCookie({
      sub: customer.id,
      email: customer.email,
      name: customer.name,
    });

    const migratedCount = await mergeGuestClosetToCustomer(customer.id);

    return jsonOk({
      customer: { id: customer.id, email: customer.email, name: customer.name },
      migratedDesigns: migratedCount,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/customer/auth/login");
  }
}
