import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@vybex.example";
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || "VybexAdmin!ChangeMe2026";
  const adminName = process.env.SEED_ADMIN_NAME || "VYBEX Administrator";

  const weak =
    adminPassword.length < 12 ||
    /REPLACE|ChangeMe|password|admin123/i.test(adminPassword);
  if (weak) {
    throw new Error(
      "Refusing to seed: SEED_ADMIN_PASSWORD is a placeholder or too weak. " +
        "Set a unique password of at least 12 characters in .env, then run the seed again."
    );
  }

  const passwordHash = await hashPassword(adminPassword);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: { name: adminName, active: true },
    create: {
      email: adminEmail,
      name: adminName,
      role: "SUPER_ADMIN",
      passwordHash,
      active: true,
    },
  });

  await prisma.businessSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      brandName: "VYBEX",
      legalEntityName: "VYBEX Apparel Studio (Legal Entity TBD in Admin)",
      taxIdPlaceholder: "GST / Tax ID Pending Configuration",
      whatsappNumber: "",
      supportEmail: "hello@vybex.placeholder",
      supportPhone: "Pending Phone Configuration",
      businessAddress: "Studio Address Pending Configuration in Admin",
      currencyCode: "INR",
      currencySymbol: "₹",
      shippingFlatMinor: 9900,
      freeShippingThresholdMinor: 249900,
      dualSidePrintFeeMinor: 25000,
      shippingIsPlaceholder: true,
      paymentGatewayEnabled: false,
      paymentProviderName: "WhatsApp Manual Confirmation (Gateway Phase-Ready)",
      enquiryDisclaimer:
        "All listed prices, fabric specs, measurements, and shipping rates are temporary placeholders pending final confirmation via WhatsApp prior to payment.",
    },
  });

  await prisma.productionSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      dtfRollWidthCm: 58.0,
      rollSafeMarginCm: 1.5,
      maxSinglePrintHeightCm: 45.0,
      frontZoneWidthCm: 28.0,
      frontZoneHeightCm: 36.0,
      backZoneWidthCm: 30.0,
      backZoneHeightCm: 40.0,
      targetPrintDpi: 300,
      minAcceptableDpi: 150,
      recommendedDpi: 300,
      mirrorOutputForFilm: true,
      blankGarmentCostMinor: 35000,
      dtfCostPerSqCmMinor: 15.0,
      heatPressNotes:
        "TBD — Enter verified DTF film peel & heat-press parameters from supplier testing.",
      settingsArePlaceholder: true,
    },
  });

  const black = await prisma.garmentColor.upsert({
    where: { code: "black" },
    update: { name: "Pure Black", hex: "#0A0A0A", isDark: true, active: true, sortOrder: 1 },
    create: {
      code: "black",
      name: "Pure Black",
      hex: "#0A0A0A",
      isDark: true,
      active: true,
      sortOrder: 1,
    },
  });

  const white = await prisma.garmentColor.upsert({
    where: { code: "white" },
    update: { name: "Pure White", hex: "#FFFFFF", isDark: false, active: true, sortOrder: 2 },
    create: {
      code: "white",
      name: "Pure White",
      hex: "#FFFFFF",
      isDark: false,
      active: true,
      sortOrder: 2,
    },
  });

  const regular = await prisma.fitType.upsert({
    where: { code: "regular" },
    update: {
      name: "Regular Fit",
      description: "Structured everyday silhouette with clean shoulder seams.",
      priceDeltaMinor: 0,
      silhouetteScale: 1.0,
      sortOrder: 1,
    },
    create: {
      code: "regular",
      name: "Regular Fit",
      description: "Structured everyday silhouette with clean shoulder seams.",
      priceDeltaMinor: 0,
      silhouetteScale: 1.0,
      active: true,
      sortOrder: 1,
    },
  });

  const oversized = await prisma.fitType.upsert({
    where: { code: "oversized" },
    update: {
      name: "Oversized Fit",
      description: "Dropped-shoulder boxy streetwear drape with generous sleeve volume.",
      priceDeltaMinor: 15000,
      silhouetteScale: 1.14,
      sortOrder: 2,
    },
    create: {
      code: "oversized",
      name: "Oversized Fit",
      description: "Dropped-shoulder boxy streetwear drape with generous sleeve volume.",
      priceDeltaMinor: 15000,
      silhouetteScale: 1.14,
      active: true,
      sortOrder: 2,
    },
  });

  const sizesData = [
    { code: "S", name: "Small", sortOrder: 1, reg: [98, 68, 44, 21], ovr: [112, 72, 52, 23] },
    { code: "M", name: "Medium", sortOrder: 2, reg: [104, 71, 46, 22], ovr: [118, 74, 54, 24] },
    { code: "L", name: "Large", sortOrder: 3, reg: [110, 73, 48, 23], ovr: [124, 77, 56, 25] },
    { code: "XL", name: "Extra Large", sortOrder: 4, reg: [116, 76, 50, 24], ovr: [130, 79, 58, 26] },
    { code: "XXL", name: "2X Large", sortOrder: 5, reg: [122, 78, 52, 25], ovr: [136, 82, 60, 27] },
  ];

  const sizeRecords = [];
  for (const s of sizesData) {
    const size = await prisma.sizeOption.upsert({
      where: { code: s.code },
      update: { name: s.name, sortOrder: s.sortOrder, active: true },
      create: { code: s.code, name: s.name, priceDeltaMinor: 0, sortOrder: s.sortOrder, active: true },
    });
    sizeRecords.push(size);

    await prisma.sizeMeasurement.upsert({
      where: { fitId_sizeId: { fitId: regular.id, sizeId: size.id } },
      update: {},
      create: {
        fitId: regular.id,
        sizeId: size.id,
        chestCm: s.reg[0],
        lengthCm: s.reg[1],
        shoulderCm: s.reg[2],
        sleeveCm: s.reg[3],
        isPlaceholder: true,
        note: "Placeholder measurement — confirm with actual supplier garment spec sheet.",
      },
    });

    await prisma.sizeMeasurement.upsert({
      where: { fitId_sizeId: { fitId: oversized.id, sizeId: size.id } },
      update: {},
      create: {
        fitId: oversized.id,
        sizeId: size.id,
        chestCm: s.ovr[0],
        lengthCm: s.ovr[1],
        shoulderCm: s.ovr[2],
        sleeveCm: s.ovr[3],
        isPlaceholder: true,
        note: "Placeholder measurement — confirm with actual supplier garment spec sheet.",
      },
    });
  }

  const productsSeed = [
    {
      slug: "vybex-custom-studio-tee",
      name: "VYBEX Studio Custom Tee",
      subtitle: "Cotton-based blank engineered for roll-based DTF front & back printing.",
      description:
        "Our flagship custom streetwear canvas. Available in Obsidian Black and Off-White Bone across Regular and Oversized silhouettes. Exact fabric GSM and cotton composition percentage remain configurable in Admin once supplier batch testing is confirmed.",
      category: "Custom T-Shirts",
      basePriceMinor: 99900,
      featured: true,
    },
    {
      slug: "vybex-editorial-graphic-tee",
      name: "VYBEX Editorial Series Tee",
      subtitle: "Curated studio graphics printed on demand via transparent DTF roll workflow.",
      description:
        "Pair official VYBEX studio vector graphics with your own text or upload. Inspected at 300 DPI before roll printing.",
      category: "Graphic T-Shirts",
      basePriceMinor: 109900,
      featured: true,
    },
    {
      slug: "vybex-minimal-blank-tee",
      name: "VYBEX Core Street Blank",
      subtitle: "Clean unprinted or subtle chest-mark cotton tee in Regular or Oversized fit.",
      description:
        "Architectural streetwear proportions ready as an essential blank or custom left-chest DTF emblem piece.",
      category: "Core Blanks",
      basePriceMinor: 79900,
      featured: false,
    },
  ];

  const colors = [black, white];
  const fits = [regular, oversized];

  for (const p of productsSeed) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        subtitle: p.subtitle,
        description: p.description,
        category: p.category,
        featured: p.featured,
      },
      create: {
        ...p,
        fabricGsmLabel: "TBD — Pending GSM Confirmation (Configure in Admin)",
        cottonCompositionLabel: "Cotton-based (Exact % composition TBD in Admin)",
        fabricIsPlaceholder: true,
        priceIsPlaceholder: true,
        customizable: true,
        active: true,
      },
    });

    for (const color of colors) {
      for (const fit of fits) {
        for (const size of sizeRecords) {
          const sku = `${p.slug.toUpperCase().slice(0, 10)}-${color.code.toUpperCase()}-${fit.code.slice(0, 3).toUpperCase()}-${size.code}`;
          await prisma.productVariant.upsert({
            where: {
              productId_colorId_fitId_sizeId: {
                productId: product.id,
                colorId: color.id,
                fitId: fit.id,
                sizeId: size.id,
              },
            },
            update: {},
            create: {
              productId: product.id,
              colorId: color.id,
              fitId: fit.id,
              sizeId: size.id,
              sku,
              stockQty: 100,
              inStock: true,
            },
          });
        }
      }
    }
  }

  const designsSeed = [
    {
      slug: "vybex-monolith",
      title: "VYBEX Monolith Mark",
      category: "Typography",
      description: "High-contrast brutalist wordmark with acid-lime coordinate frame.",
      filePath: "/designs/vybex-monolith.svg",
      defaultWidthCm: 24,
      defaultHeightCm: 14,
      recommendedOn: "both",
      tags: "editorial,wordmark,lime",
      featured: true,
      sortOrder: 1,
    },
    {
      slug: "vybex-kinetic-grid",
      title: "Kinetic Tech Grid",
      category: "Geometric",
      description: "Modular technical blueprint matrix for oversized back prints.",
      filePath: "/designs/vybex-kinetic-grid.svg",
      defaultWidthCm: 26,
      defaultHeightCm: 28,
      recommendedOn: "black",
      tags: "grid,back-print,tech",
      featured: true,
      sortOrder: 2,
    },
    {
      slug: "vybex-wave-form",
      title: "Sub-Bass Wave Form",
      category: "Abstract",
      description: "Clean contour interference waves with restrained acid-lime highlight.",
      filePath: "/designs/vybex-wave-form.svg",
      defaultWidthCm: 22,
      defaultHeightCm: 22,
      recommendedOn: "both",
      tags: "abstract,wave,minimal",
      featured: true,
      sortOrder: 3,
    },
    {
      slug: "vybex-cyber-seal",
      title: "Studio Spec Seal",
      category: "Emblems",
      description: "Circular precision inspection crest ideal for left chest or upper back.",
      filePath: "/designs/vybex-cyber-seal.svg",
      defaultWidthCm: 12,
      defaultHeightCm: 12,
      recommendedOn: "both",
      tags: "chest,seal,crest",
      featured: true,
      sortOrder: 4,
    },
    {
      slug: "vybex-static-pulse",
      title: "Static Pulse Vertical",
      category: "Typography",
      description: "Vertical spine-aligned telemetry graphic for front or back placement.",
      filePath: "/designs/vybex-static-pulse.svg",
      defaultWidthCm: 16,
      defaultHeightCm: 30,
      recommendedOn: "black",
      tags: "vertical,spine,streetwear",
      featured: false,
      sortOrder: 5,
    },
    {
      slug: "vybex-apex-crest",
      title: "Apex Architectural Frame",
      category: "Geometric",
      description: "Minimalist obsidian & bone framed emblem for crisp white or black tees.",
      filePath: "/designs/vybex-apex-crest.svg",
      defaultWidthCm: 22,
      defaultHeightCm: 24,
      recommendedOn: "white",
      tags: "architectural,frame,minimal",
      featured: false,
      sortOrder: 6,
    },
  ];

  for (const d of designsSeed) {
    await prisma.designAsset.upsert({
      where: { slug: d.slug },
      update: d,
      create: { ...d, mimeType: "image/svg+xml", active: true },
    });
  }

  console.log("VYBEX seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
