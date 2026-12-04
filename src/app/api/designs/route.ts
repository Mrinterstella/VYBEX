import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { jsonOk, handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim();
    const q = searchParams.get("q")?.trim();

    const designs = await prisma.designAsset.findMany({
      where: {
        active: true,
        ...(category && category !== "all" ? { category } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q } },
                { tags: { contains: q } },
                { description: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    });

    return jsonOk({ designs });
  } catch (err) {
    return handleApiError(err, "GET /api/designs");
  }
}
