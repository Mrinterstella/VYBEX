import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { jsonOk, handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim();
    const q = searchParams.get("q")?.trim();
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const where = {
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
    };

    const hasPagination = pageParam !== null || limitParam !== null;
    const rawLimit = Number.parseInt(limitParam ?? "24", 10);
    const rawPage = Number.parseInt(pageParam ?? "1", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 24;
    const page = Number.isFinite(rawPage) ? Math.max(rawPage, 1) : 1;

    const designs = await prisma.designAsset.findMany({
      where,
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
      ...(hasPagination ? { skip: (page - 1) * limit, take: limit } : {}),
    });

    const payload = hasPagination
      ? {
          designs,
          pagination: {
            page,
            limit,
            total: await prisma.designAsset.count({ where }),
          },
        }
      : { designs };

    const res = jsonOk(payload);
    res.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res;
  } catch (err) {
    return handleApiError(err, "GET /api/designs");
  }
}
