import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import {
  mergeGuestClosetToCustomer,
  setCustomerSessionCookie,
} from "@/lib/customer-auth";
import { checkRateLimit, getClientIp, handleApiError, jsonError, jsonOk } from "@/lib/http";
import { customerRegisterSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`cust-reg:${ip}`, 12, 60 * 60 * 1000)) {
      return jsonError("Too many registration attempts. Please try again later.", 429);
    }

    const body = await req.json();
    const parsed = customerRegisterSchema.parse(body);
    const normalizedEmail = parsed.email.toLowerCase();

    const existing = await prisma.customer.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      return jsonError("An account with this email already exists. Please sign in.", 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const customer = await prisma.customer.create({
      data: {
        email: normalizedEmail,
        name: parsed.name,
        passwordHash,
        lastLoginAt: new Date(),
      },
      select: { id: true, email: true, name: true },
    });

    await setCustomerSessionCookie({
      sub: customer.id,
      email: customer.email,
      name: customer.name,
    });

    const migratedCount = await mergeGuestClosetToCustomer(customer.id);

    return jsonOk(
      {
        customer: { id: customer.id, email: customer.email, name: customer.name },
        migratedDesigns: migratedCount,
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/customer/auth/register");
  }
}
