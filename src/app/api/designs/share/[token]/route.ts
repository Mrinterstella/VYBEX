import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const design = await prisma.savedDesign.findUnique({
      where: { shareToken: token },
      select: {
        id: true,
        name: true,
        shareEnabled: true,
        category: true,
        productSlug: true,
        colorCode: true,
        fitCode: true,
        sizeCode: true,
        customConfigJson: true,
        previewFrontUrl: true,
        previewBackUrl: true,
        activeVersionNum: true,
        updatedAt: true,
      },
    });

    if (!design || !design.shareEnabled) {
      return jsonError("This shared VYBEX design preview is unavailable or private.", 404);
    }

    return jsonOk({
      preview: {
        id: design.id,
        name: design.name,
        category: design.category,
        productSlug: design.productSlug,
        colorCode: design.colorCode,
        fitCode: design.fitCode,
        sizeCode: design.sizeCode,
        customConfig: JSON.parse(design.customConfigJson),
        previewFrontUrl: design.previewFrontUrl,
        previewBackUrl: design.previewBackUrl,
        activeVersionNum: design.activeVersionNum,
        updatedAt: design.updatedAt,
      },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/designs/share/[token]");
  }
}
