import { prisma } from "@/lib/db";

export async function getPublicCatalog() {
  const [
    products,
    colors,
    fits,
    sizes,
    measurements,
    designs,
    businessSetting,
    productionSetting,
  ] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
      include: {
        variants: {
          include: {
            color: true,
            fit: true,
            size: true,
          },
        },
      },
    }),
    prisma.garmentColor.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.fitType.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.sizeOption.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.sizeMeasurement.findMany({
      include: { fit: true, size: true },
      orderBy: [{ fit: { sortOrder: "asc" } }, { size: { sortOrder: "asc" } }],
    }),
    prisma.designAsset.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }],
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
    prisma.productionSetting.findUnique({ where: { id: "default" } }),
  ]);

  return {
    products,
    colors,
    fits,
    sizes,
    measurements,
    designs,
    businessSetting,
    productionSetting: productionSetting
      ? {
          dtfRollWidthCm: productionSetting.dtfRollWidthCm,
          rollSafeMarginCm: productionSetting.rollSafeMarginCm,
          maxSinglePrintHeightCm: productionSetting.maxSinglePrintHeightCm,
          frontZoneWidthCm: productionSetting.frontZoneWidthCm,
          frontZoneHeightCm: productionSetting.frontZoneHeightCm,
          backZoneWidthCm: productionSetting.backZoneWidthCm,
          backZoneHeightCm: productionSetting.backZoneHeightCm,
          targetPrintDpi: productionSetting.targetPrintDpi,
          minAcceptableDpi: productionSetting.minAcceptableDpi,
          recommendedDpi: productionSetting.recommendedDpi,
          mirrorOutputForFilm: productionSetting.mirrorOutputForFilm,
          heatPressNotes: productionSetting.heatPressNotes,
          settingsArePlaceholder: productionSetting.settingsArePlaceholder,
        }
      : null,
  };
}
