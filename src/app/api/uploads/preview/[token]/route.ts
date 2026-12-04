import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { CART_COOKIE_NAME, getAdminSession } from "@/lib/auth";
import { readPrivateBuffer } from "@/lib/storage";
import { jsonError, handleApiError } from "@/lib/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const upload = await prisma.artworkUpload.findUnique({
      where: { previewToken: token },
    });
    if (!upload) {
      return jsonError("Artwork preview not found.", 404);
    }

    const cookieStore = await cookies();
    const cartSession = cookieStore.get(CART_COOKIE_NAME)?.value;
    const adminSession = await getAdminSession();

    if (!adminSession && cartSession !== upload.sessionToken) {
      return jsonError("Unauthorized access to private upload preview.", 403);
    }

    const buf = await readPrivateBuffer("uploads", upload.storagePath);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": upload.mimeType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/uploads/preview/[token]");
  }
}
