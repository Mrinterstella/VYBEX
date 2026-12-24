import { NextRequest, NextResponse } from "next/server";
import { renderPresetBackSvgBySlug, renderPresetSvgBySlug } from "@/lib/presetCatalog50";

const SLUG_PATTERN = /^[a-z0-9-]+$/;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug || !SLUG_PATTERN.test(slug)) {
    return NextResponse.json({ ok: false, error: "Invalid preset slug" }, { status: 404 });
  }

  const side = req.nextUrl.searchParams.get("side") === "back" ? "back" : "front";
  const svg =
    side === "back" ? renderPresetBackSvgBySlug(slug) : renderPresetSvgBySlug(slug);
  if (!svg) {
    return NextResponse.json({ ok: false, error: "Preset not found" }, { status: 404 });
  }

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
