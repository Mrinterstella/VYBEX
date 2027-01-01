import { NextResponse } from "next/server";
import { readPrivateBuffer } from "@/lib/storage";
import { getStudioAssetById } from "@/lib/website-studio-store";

const SAFE_ASSET_ID_RE = /^wsa_[a-f0-9]{16}$/;

/**
 * Public read-only asset stream strictly scoped to Website Studio assets.
 * Never serves customer artwork uploads, previews, or production files.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  try {
    const { assetId } = await context.params;
    if (!SAFE_ASSET_ID_RE.test(assetId)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const asset = await getStudioAssetById(assetId);
    if (!asset) {
      return new NextResponse("Not found", { status: 404 });
    }

    const buf = await readPrivateBuffer("studio-assets", asset.filename);
    const headers: Record<string, string> = {
      "Content-Type": asset.mimeType,
      "Content-Length": String(buf.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    };

    if (asset.mimeType === "image/svg+xml") {
      headers["Content-Security-Policy"] =
        "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";
    }

    return new NextResponse(new Uint8Array(buf), { status: 200, headers });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
