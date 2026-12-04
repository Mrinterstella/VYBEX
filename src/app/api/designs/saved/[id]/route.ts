import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  generateShareToken,
  getCustomerSession,
  readGuestClosetToken,
} from "@/lib/customer-auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";
import { savedDesignPatchSchema } from "@/lib/validators";

async function loadOwnedDesign(id: string) {
  const session = await getCustomerSession();
  const guestToken = session ? null : await readGuestClosetToken();
  const design = await prisma.savedDesign.findUnique({
    where: { id },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 30,
      },
    },
  });
  if (!design) {
    return { error: jsonError("Saved design not found.", 404) };
  }
  const isOwner = session
    ? design.customerId === session.sub
    : design.customerId === null && Boolean(guestToken) && design.guestToken === guestToken;

  if (!isOwner) {
    return { error: jsonError("Access denied to this saved design.", 403) };
  }
  return { design, session, guestToken };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const res = await loadOwnedDesign(id);
    if ("error" in res && res.error) return res.error;
    const { design } = res;
    return jsonOk({
      item: {
        ...design,
        customConfig: JSON.parse(design.customConfigJson),
      },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/designs/saved/[id]");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const res = await loadOwnedDesign(id);
    if ("error" in res && res.error) return res.error;
    const { design } = res;

    const body = await req.json();
    const parsed = savedDesignPatchSchema.parse(body);

    if (parsed.renameVersionId && parsed.renameVersionLabel) {
      await prisma.savedDesignVersion.updateMany({
        where: { id: parsed.renameVersionId, savedDesignId: design.id },
        data: { label: parsed.renameVersionLabel },
      });
    }

    if (parsed.deleteVersionId) {
      await prisma.savedDesignVersion.deleteMany({
        where: { id: parsed.deleteVersionId, savedDesignId: design.id },
      });
    }

    let restoreData: {
      customConfigJson?: string;
      colorCode?: string;
      fitCode?: string;
      sizeCode?: string;
      activeVersionNum?: number;
    } = {};

    if (parsed.restoreVersionId) {
      const targetVersion = await prisma.savedDesignVersion.findFirst({
        where: { id: parsed.restoreVersionId, savedDesignId: design.id },
      });
      if (!targetVersion) {
        return jsonError("Version snapshot not found.", 404);
      }
      restoreData = {
        customConfigJson: targetVersion.customConfigJson,
        colorCode: targetVersion.colorCode,
        fitCode: targetVersion.fitCode,
        sizeCode: targetVersion.sizeCode,
        activeVersionNum: targetVersion.versionNumber,
      };
    }

    let createdVersionNum: number | undefined;
    if (parsed.createVersionLabel) {
      const maxNum = design.versions[0]?.versionNumber ?? design.activeVersionNum;
      createdVersionNum = maxNum + 1;
      await prisma.savedDesignVersion.create({
        data: {
          savedDesignId: design.id,
          versionNumber: createdVersionNum,
          label: parsed.createVersionLabel,
          colorCode: parsed.colorCode ?? design.colorCode,
          fitCode: parsed.fitCode ?? design.fitCode,
          sizeCode: parsed.sizeCode ?? design.sizeCode,
          customConfigJson: parsed.customConfig
            ? JSON.stringify(parsed.customConfig)
            : design.customConfigJson,
        },
      });
    }

    const updated = await prisma.savedDesign.update({
      where: { id: design.id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.category !== undefined ? { category: parsed.category } : {}),
        ...(parsed.isFavorite !== undefined ? { isFavorite: parsed.isFavorite } : {}),
        ...(parsed.shareEnabled !== undefined ? { shareEnabled: parsed.shareEnabled } : {}),
        ...(parsed.colorCode !== undefined ? { colorCode: parsed.colorCode } : {}),
        ...(parsed.fitCode !== undefined ? { fitCode: parsed.fitCode } : {}),
        ...(parsed.sizeCode !== undefined ? { sizeCode: parsed.sizeCode } : {}),
        ...(parsed.customConfig !== undefined
          ? { customConfigJson: JSON.stringify(parsed.customConfig) }
          : {}),
        ...(parsed.previewFrontUrl !== undefined
          ? { previewFrontUrl: parsed.previewFrontUrl }
          : {}),
        ...(parsed.previewBackUrl !== undefined
          ? { previewBackUrl: parsed.previewBackUrl }
          : {}),
        ...restoreData,
        ...(createdVersionNum !== undefined ? { activeVersionNum: createdVersionNum } : {}),
        lastEditedAt: new Date(),
      },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 30 } },
    });

    return jsonOk({
      item: {
        ...updated,
        customConfig: JSON.parse(updated.customConfigJson),
      },
    });
  } catch (err) {
    return handleApiError(err, "PATCH /api/designs/saved/[id]");
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const res = await loadOwnedDesign(id);
    if ("error" in res && res.error) return res.error;
    const { design, session, guestToken } = res;

    const duplicated = await prisma.savedDesign.create({
      data: {
        customerId: session ? session.sub : null,
        guestToken: session ? null : guestToken,
        shareToken: generateShareToken(),
        shareEnabled: false,
        name: `${design.name} (Copy)`,
        category: design.category,
        isFavorite: false,
        productId: design.productId,
        productSlug: design.productSlug,
        colorCode: design.colorCode,
        fitCode: design.fitCode,
        sizeCode: design.sizeCode,
        customConfigJson: design.customConfigJson,
        previewFrontUrl: design.previewFrontUrl,
        previewBackUrl: design.previewBackUrl,
        activeVersionNum: 1,
        versions: {
          create: {
            versionNumber: 1,
            label: "Duplicated Copy",
            colorCode: design.colorCode,
            fitCode: design.fitCode,
            sizeCode: design.sizeCode,
            customConfigJson: design.customConfigJson,
          },
        },
      },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 10 } },
    });

    return jsonOk(
      {
        item: {
          ...duplicated,
          customConfig: JSON.parse(duplicated.customConfigJson),
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err, "POST /api/designs/saved/[id]");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const res = await loadOwnedDesign(id);
    if ("error" in res && res.error) return res.error;

    await prisma.savedDesign.delete({ where: { id } });
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return handleApiError(err, "DELETE /api/designs/saved/[id]");
  }
}
