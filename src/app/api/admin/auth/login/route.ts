import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  ADMIN_COOKIE_NAME,
  signAdminJwt,
  verifyPassword,
} from "@/lib/auth";
import { adminLoginSchema } from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { logEvent, recordAuditLog } from "@/lib/logger";
import type { AdminRole } from "@/lib/constants";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`admin-login:${ip}`, 10, 15 * 60_000)) {
      return jsonError("Too many login attempts. Please wait 15 minutes.", 429);
    }

    const body = await req.json();
    const parsed = adminLoginSchema.parse(body);
    const email = parsed.email.toLowerCase();

    const user = await prisma.adminUser.findUnique({ where: { email } });
    if (!user || !user.active) {
      logEvent("warn", "admin_login_failed_unknown", { email, ip });
      return jsonError("Invalid email or password.", 401);
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      logEvent("warn", "admin_login_failed_password", { email, ip });
      return jsonError("Invalid email or password.", 401);
    }

    await prisma.adminUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const jwt = await signAdminJwt({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as AdminRole,
    });

    await recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: "ADMIN_LOGIN",
      entityType: "AdminUser",
      entityId: user.id,
      details: { ip },
    });

    const res = jsonOk({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
    res.cookies.set(ADMIN_COOKIE_NAME, jwt, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    return handleApiError(err, "POST /api/admin/auth/login");
  }
}
