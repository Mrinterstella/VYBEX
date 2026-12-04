import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  generateShareToken,
  getCustomerSession,
  getOrCreateGuestClosetToken,
  readGuestClosetToken,
} from "@/lib/customer-auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { savedDesignUpsertSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const session = await getCustomerSession();
    const guestToken = session ? null : await readGuestClosetToken();

    if (!session && !guestToken) {
      return jsonOk({
        authenticated: false,
        customer: null,
        items: [],
      });
    }

    const category = req.nextUrl.searchParams.get("category")?.toUpperCase() || "ALL";
    const queryText = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
    const sortBy = req.nextUrl.searchParams.get("sort") || "recent";

    const rows = await prisma.savedDesign.findMany({
      where: session
        ? { customerId: session.sub }
        : { guestToken: guestToken ?? "", customerId: null },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 25,
        },
      },
      orderBy:
        sortBy === "name"
          ? { name: "asc" }
          : { lastEditedAt: "desc" },
    });

    const filtered = rows.filter((row) => {
      if (category === "FAVORITES" && !row.isFavorite) return false;
      if (category === "DRAFT" && row.category !== "DRAFT") return false;
      if (category === "COMPLETED" && row.category !== "COMPLETED") return false;
      if (
        queryText &&
        !row.name.toLowerCase().includes(queryText) &&
        !row.colorCode.toLowerCase().includes(queryText) &&
        !row.fitCode.toLowerCase().includes(queryText)
      ) {
        return false;
      }
      return true;
    });

    const items = category === "RECENT" ? filtered.slice(0, 12) : filtered;

    return jsonOk({
      authenticated: Boolean(session),
      customer: session
        ? { id: session.sub, email: session.email, name: session.name }
        : null,
      items: items.map((item) => ({
        ...item,
        customConfig: JSON.parse(item.customConfigJson),
      })),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/designs/saved");
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCustomerSession();
    const guestToken = session ? null : await getOrCreateGuestClosetToken();

    const body = await req.json();
    const parsed = savedDesignUpsertSchema.parse(body);
    const customConfigJson = JSON.stringify(parsed.customConfig);

    if (parsed.savedId) {
      const existing = await prisma.savedDesign.findUnique({
        where: { id: parsed.savedId },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });

      if (!existing) {
        return jsonError("Saved design not found.", 404);
      }

      const isOwner = session
        ? existing.customerId === session.sub
        : existing.customerId === null && existing.guestToken === guestToken;

      if (!isOwner) {
        return jsonError("You do not have access to update this saved design.", 403);
      }

      let nextVersionNum = existing.activeVersionNum;
      if (parsed.createVersionLabel) {
        const latestNum = existing.versions[0]?.versionNumber ?? existing.activeVersionNum;
        nextVersionNum = latestNum + 1;
        await prisma.savedDesignVersion.create({
          data: {
            savedDesignId: existing.id,
            versionNumber: nextVersionNum,
            label: parsed.createVersionLabel,
            colorCode: parsed.colorCode,
            fitCode: parsed.fitCode,
            sizeCode: parsed.sizeCode,
            customConfigJson,
          },
        });
      }

      const updated = await prisma.savedDesign.update({
        where: { id: existing.id },
        data: {
          name: parsed.name,
          category: parsed.category,
          ...(parsed.isFavorite !== undefined ? { isFavorite: parsed.isFavorite } : {}),
          productId: parsed.productId ?? existing.productId,
          productSlug: parsed.productSlug,
          colorCode: parsed.colorCode,
          fitCode: parsed.fitCode,
          sizeCode: parsed.sizeCode,
          customConfigJson,
          ...(parsed.previewFrontUrl !== undefined
            ? { previewFrontUrl: parsed.previewFrontUrl }
            : {}),
          ...(parsed.previewBackUrl !== undefined
            ? { previewBackUrl: parsed.previewBackUrl }
            : {}),
          activeVersionNum: nextVersionNum,
          lastEditedAt: new Date(),
        },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 25 } },
      });

      return jsonOk({
        authenticated: Boolean(session),
        item: {
          ...updated,
          customConfig: JSON.parse(updated.customConfigJson),
        },
      });
    }

    const created = await prisma.savedDesign.create({
      data: {
        customerId: session ? session.sub : null,
        guestToken: session ? null : guestToken,
        shareToken: generateShareToken(),
        shareEnabled: false,
        name: parsed.name,
        category: parsed.category,
        isFavorite: parsed.isFavorite ?? false,
        productId: parsed.productId ?? null,
        productSlug: parsed.productSlug,
        colorCode: parsed.colorCode,
        fitCode: parsed.fitCode,
        sizeCode: parsed.sizeCode,
        customConfigJson,
        previewFrontUrl: parsed.previewFrontUrl ?? null,
        previewBackUrl: parsed.previewBackUrl ?? null,
        activeVersionNum: 1,
        versions: {
          create: {
            versionNumber: 1,
            label: parsed.createVersionLabel || "Initial Design",
            colorCode: parsed.colorCode,
            fitCode: parsed.fitCode,
            sizeCode: parsed.sizeCode,
            customConfigJson,
          },
        },
      },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 25 } },
    });

    return jsonOk(
      {
        authenticated: Boolean(session),
        item: {
          ...created,
          customConfig: JSON.parse(created.customConfigJson),
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/designs/saved");
  }
}
