import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

type Row = Record<string, unknown>;

type MockStore = Record<string, Row[]>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  vybexMockStore: MockStore | undefined;
};

function createSeededMockStore(): MockStore {
  const now = new Date();

  const businessSetting: Row[] = [
    {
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
      updatedAt: now,
    },
  ];

  const productionSetting: Row[] = [
    {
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
      updatedAt: now,
    },
  ];

  const garmentColor: Row[] = [
    { id: "col_black", code: "black", name: "BLACK", hex: "#0A0A0A", isDark: true, active: true, sortOrder: 1 },
    { id: "col_white", code: "white", name: "WHITE", hex: "#FFFFFF", isDark: false, active: true, sortOrder: 2 },
  ];

  const fitType: Row[] = [
    {
      id: "fit_regular",
      code: "regular",
      name: "Regular Fit",
      description: "Structured everyday silhouette with clean shoulder seams.",
      priceDeltaMinor: 0,
      silhouetteScale: 1.0,
      active: true,
      sortOrder: 1,
    },
    {
      id: "fit_oversized",
      code: "oversized",
      name: "Oversized Fit",
      description: "Dropped-shoulder boxy streetwear drape with generous sleeve volume.",
      priceDeltaMinor: 15000,
      silhouetteScale: 1.14,
      active: true,
      sortOrder: 2,
    },
  ];

  const sizesData = [
    { id: "size_S", code: "S", name: "Small", sortOrder: 1, reg: [98, 68, 44, 21], ovr: [112, 72, 52, 23] },
    { id: "size_M", code: "M", name: "Medium", sortOrder: 2, reg: [104, 71, 46, 22], ovr: [118, 74, 54, 24] },
    { id: "size_L", code: "L", name: "Large", sortOrder: 3, reg: [110, 73, 48, 23], ovr: [124, 77, 56, 25] },
    { id: "size_XL", code: "XL", name: "Extra Large", sortOrder: 4, reg: [116, 76, 50, 24], ovr: [130, 79, 58, 26] },
    { id: "size_XXL", code: "XXL", name: "2X Large", sortOrder: 5, reg: [122, 78, 52, 25], ovr: [136, 82, 60, 27] },
  ];

  const sizeOption: Row[] = sizesData.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    priceDeltaMinor: 0,
    sortOrder: s.sortOrder,
    active: true,
  }));

  const sizeMeasurement: Row[] = [];
  for (const s of sizesData) {
    sizeMeasurement.push({
      id: `meas_reg_${s.code}`,
      fitId: "fit_regular",
      sizeId: s.id,
      chestCm: s.reg[0],
      lengthCm: s.reg[1],
      shoulderCm: s.reg[2],
      sleeveCm: s.reg[3],
      isPlaceholder: true,
      note: "Placeholder measurement — confirm with actual supplier garment spec sheet.",
    });
    sizeMeasurement.push({
      id: `meas_ovr_${s.code}`,
      fitId: "fit_oversized",
      sizeId: s.id,
      chestCm: s.ovr[0],
      lengthCm: s.ovr[1],
      shoulderCm: s.ovr[2],
      sleeveCm: s.ovr[3],
      isPlaceholder: true,
      note: "Placeholder measurement — confirm with actual supplier garment spec sheet.",
    });
  }

  const product: Row[] = [
    {
      id: "prod_studio",
      slug: "vybex-custom-studio-tee",
      name: "VYBEX Studio Custom Tee",
      subtitle: "Cotton-based blank engineered for roll-based DTF front & back printing.",
      description:
        "Our flagship custom streetwear canvas. Available in Obsidian Black and Off-White Bone across Regular and Oversized silhouettes. Exact fabric GSM and cotton composition percentage remain configurable in Admin once supplier batch testing is confirmed.",
      category: "Custom T-Shirts",
      fabricGsmLabel: "TBD — Pending GSM Confirmation (Configure in Admin)",
      cottonCompositionLabel: "Cotton-based (Exact % composition TBD in Admin)",
      fabricIsPlaceholder: true,
      basePriceMinor: 99900,
      priceIsPlaceholder: true,
      customizable: true,
      active: true,
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prod_editorial",
      slug: "vybex-editorial-graphic-tee",
      name: "VYBEX Editorial Series Tee",
      subtitle: "Curated studio graphics printed on demand via transparent DTF roll workflow.",
      description:
        "Pair official VYBEX studio vector graphics with your own text or upload. Inspected at 300 DPI before roll printing.",
      category: "Graphic T-Shirts",
      fabricGsmLabel: "TBD — Pending GSM Confirmation (Configure in Admin)",
      cottonCompositionLabel: "Cotton-based (Exact % composition TBD in Admin)",
      fabricIsPlaceholder: true,
      basePriceMinor: 109900,
      priceIsPlaceholder: true,
      customizable: true,
      active: true,
      featured: true,
      createdAt: new Date(now.getTime() + 1000),
      updatedAt: new Date(now.getTime() + 1000),
    },
    {
      id: "prod_blank",
      slug: "vybex-minimal-blank-tee",
      name: "VYBEX Core Street Blank",
      subtitle: "Clean unprinted or subtle chest-mark cotton tee in Regular or Oversized fit.",
      description:
        "Architectural streetwear proportions ready as an essential blank or custom left-chest DTF emblem piece.",
      category: "Core Blanks",
      fabricGsmLabel: "TBD — Pending GSM Confirmation (Configure in Admin)",
      cottonCompositionLabel: "Cotton-based (Exact % composition TBD in Admin)",
      fabricIsPlaceholder: true,
      basePriceMinor: 79900,
      priceIsPlaceholder: true,
      customizable: true,
      active: true,
      featured: false,
      createdAt: new Date(now.getTime() + 2000),
      updatedAt: new Date(now.getTime() + 2000),
    },
  ];

  const productVariant: Row[] = [];
  for (const p of product) {
    for (const c of garmentColor) {
      for (const f of fitType) {
        for (const s of sizeOption) {
          const sku = `${String(p.slug).toUpperCase().slice(0, 10)}-${String(c.code).toUpperCase()}-${String(f.code).slice(0, 3).toUpperCase()}-${String(s.code)}`;
          productVariant.push({
            id: `var_${p.id}_${c.code}_${f.code}_${s.code}`,
            productId: p.id,
            colorId: c.id,
            fitId: f.id,
            sizeId: s.id,
            sku,
            priceOverrideMinor: null,
            stockQty: 100,
            inStock: true,
          });
        }
      }
    }
  }

  const designAsset: Row[] = [
    {
      id: "des_monolith",
      slug: "vybex-monolith",
      title: "VYBEX Monolith Mark",
      category: "Typography",
      description: "High-contrast brutalist wordmark with acid-lime coordinate frame.",
      filePath: "/designs/vybex-monolith.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 24,
      defaultHeightCm: 14,
      recommendedOn: "both",
      tags: "editorial,wordmark,lime",
      active: true,
      featured: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "des_kinetic",
      slug: "vybex-kinetic-grid",
      title: "Kinetic Tech Grid",
      category: "Geometric",
      description: "Modular technical blueprint matrix for oversized back prints.",
      filePath: "/designs/vybex-kinetic-grid.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 26,
      defaultHeightCm: 28,
      recommendedOn: "black",
      tags: "grid,back-print,tech",
      active: true,
      featured: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "des_wave",
      slug: "vybex-wave-form",
      title: "Sub-Bass Wave Form",
      category: "Abstract",
      description: "Clean contour interference waves with restrained acid-lime highlight.",
      filePath: "/designs/vybex-wave-form.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 22,
      defaultHeightCm: 22,
      recommendedOn: "both",
      tags: "abstract,wave,minimal",
      active: true,
      featured: true,
      sortOrder: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "des_seal",
      slug: "vybex-cyber-seal",
      title: "Studio Spec Seal",
      category: "Emblems",
      description: "Circular precision inspection crest ideal for left chest or upper back.",
      filePath: "/designs/vybex-cyber-seal.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 12,
      defaultHeightCm: 12,
      recommendedOn: "both",
      tags: "chest,seal,crest",
      active: true,
      featured: true,
      sortOrder: 4,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "des_pulse",
      slug: "vybex-static-pulse",
      title: "Static Pulse Vertical",
      category: "Typography",
      description: "Vertical spine-aligned telemetry graphic for front or back placement.",
      filePath: "/designs/vybex-static-pulse.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 16,
      defaultHeightCm: 30,
      recommendedOn: "black",
      tags: "vertical,spine,streetwear",
      active: true,
      featured: false,
      sortOrder: 5,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "des_apex",
      slug: "vybex-apex-crest",
      title: "Apex Architectural Frame",
      category: "Geometric",
      description: "Minimalist obsidian & bone framed emblem for crisp white or black tees.",
      filePath: "/designs/vybex-apex-crest.svg",
      mimeType: "image/svg+xml",
      defaultWidthCm: 22,
      defaultHeightCm: 24,
      recommendedOn: "white",
      tags: "architectural,frame,minimal",
      active: true,
      featured: false,
      sortOrder: 6,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    businessSetting,
    productionSetting,
    garmentColor,
    fitType,
    sizeOption,
    sizeMeasurement,
    product,
    productVariant,
    designAsset,
    artworkUpload: [],
    cart: [],
    cartItem: [],
    order: [],
    orderItem: [],
    orderStatusHistory: [],
    productionJob: [],
    customerEnquiry: [],
    adminUser: [],
    auditLog: [],
    customer: [],
    savedDesign: [],
    savedDesignVersion: [],
  };
}

function getStore(): MockStore {
  if (!globalForPrisma.vybexMockStore) {
    globalForPrisma.vybexMockStore = createSeededMockStore();
  }
  return globalForPrisma.vybexMockStore;
}

function table(name: string): Row[] {
  const s = getStore();
  if (!s[name]) s[name] = [];
  return s[name];
}

function matchesWhere(modelName: string, row: Row, where?: Row): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === "AND") {
      const arr = Array.isArray(cond) ? cond : [cond];
      if (!arr.every((c) => matchesWhere(modelName, row, c))) return false;
      continue;
    }
    if (key === "OR") {
      const arr = Array.isArray(cond) ? cond : [cond];
      if (!arr.some((c) => matchesWhere(modelName, row, c))) return false;
      continue;
    }
    if (key === "NOT") {
      const arr = Array.isArray(cond) ? cond : [cond];
      if (arr.some((c) => matchesWhere(modelName, row, c))) return false;
      continue;
    }

    // Compound unique keys
    if (key === "fitId_sizeId" && cond && typeof cond === "object") {
      const c = cond as Row;
      if (row.fitId !== c.fitId || row.sizeId !== c.sizeId) return false;
      continue;
    }
    if (key === "productId_colorId_fitId_sizeId" && cond && typeof cond === "object") {
      const c = cond as Row;
      if (
        row.productId !== c.productId ||
        row.colorId !== c.colorId ||
        row.fitId !== c.fitId ||
        row.sizeId !== c.sizeId
      ) {
        return false;
      }
      continue;
    }
    if (key === "savedDesignId_versionNumber" && cond && typeof cond === "object") {
      const c = cond as Row;
      if (
        row.savedDesignId !== c.savedDesignId ||
        row.versionNumber !== c.versionNumber
      ) {
        return false;
      }
      continue;
    }

    // Relation filters
    if (modelName === "cartItem" && key === "cart" && cond && typeof cond === "object") {
      const c = table("cart").find((x) => x.id === row.cartId);
      if (!c || !matchesWhere("cart", c, cond as Row)) return false;
      continue;
    }
    if (modelName === "productVariant" && key === "product" && cond && typeof cond === "object") {
      const p = table("product").find((x) => x.id === row.productId);
      if (!p || !matchesWhere("product", p, cond as Row)) return false;
      continue;
    }
    if (modelName === "orderItem" && key === "order" && cond && typeof cond === "object") {
      const o = table("order").find((x) => x.id === row.orderId);
      if (!o || !matchesWhere("order", o, cond as Row)) return false;
      continue;
    }
    if (modelName === "productionJob" && key === "orderItem" && cond && typeof cond === "object") {
      const oi = table("orderItem").find((x) => x.id === row.orderItemId);
      if (!oi || !matchesWhere("orderItem", oi, cond as Row)) return false;
      continue;
    }

    const val = row[key];
    if (cond !== null && typeof cond === "object" && !(cond instanceof Date)) {
      const c = cond as Row;
      if ("in" in c && Array.isArray(c.in)) {
        if (!c.in.includes(val)) return false;
      }
      if ("notIn" in c && Array.isArray(c.notIn)) {
        if (c.notIn.includes(val)) return false;
      }
      if ("equals" in c) {
        if (c.mode === "insensitive" && typeof val === "string" && typeof c.equals === "string") {
          if (val.toLowerCase() !== c.equals.toLowerCase()) return false;
        } else if (val !== c.equals) {
          return false;
        }
      }
      if ("contains" in c && typeof c.contains === "string") {
        if (typeof val !== "string") return false;
        const hay = c.mode === "insensitive" ? val.toLowerCase() : val;
        const needle = c.mode === "insensitive" ? c.contains.toLowerCase() : c.contains;
        if (!hay.includes(needle)) return false;
      }
      if ("not" in c) {
        if (val === c.not) return false;
      }
      if ("gt" in c && !((val as number | Date) > (c.gt as number | Date))) return false;
      if ("gte" in c && !((val as number | Date) >= (c.gte as number | Date))) return false;
      if ("lt" in c && !((val as number | Date) < (c.lt as number | Date))) return false;
      if ("lte" in c && !((val as number | Date) <= (c.lte as number | Date))) return false;
      if ("some" in c) {
        if (modelName === "order" && key === "items") {
          const items = table("orderItem").filter((i) => i.orderId === row.id);
          if (!items.some((i) => matchesWhere("orderItem", i, c.some as Row | undefined))) return false;
        }
      }
      continue;
    }

    if (val !== cond) return false;
  }
  return true;
}

function hydrateRow(modelName: string, row: Row, include?: Row, select?: Row): Row {
  const base: Row = { ...row };
  const spec = include ?? (select ? Object.fromEntries(Object.entries(select).filter(([, v]) => v)) : undefined);
  if (!spec) return base;

  const getRel = (relName: string, subSpec: unknown) => {
    const specObj = subSpec && typeof subSpec === "object" ? (subSpec as Row) : undefined;
    const subInclude = specObj?.include as Row | undefined;
    const subSelect = specObj?.select as Row | undefined;
    const subWhere = specObj?.where as Row | undefined;
    const subOrderBy = specObj?.orderBy as Row | Row[] | undefined;

    if (modelName === "product" && relName === "variants") {
      return sortRows(
        "productVariant",
        table("productVariant").filter((v) => v.productId === row.id && matchesWhere("productVariant", v, subWhere)),
        subOrderBy
      ).map((v) => hydrateRow("productVariant", v, subInclude, subSelect));
    }
    if (modelName === "productVariant") {
      if (relName === "product") {
        const p = table("product").find((x) => x.id === row.productId);
        return p ? hydrateRow("product", p, subInclude, subSelect) : null;
      }
      if (relName === "color") {
        const c = table("garmentColor").find((x) => x.id === row.colorId);
        return c ? hydrateRow("garmentColor", c, subInclude, subSelect) : null;
      }
      if (relName === "fit") {
        const f = table("fitType").find((x) => x.id === row.fitId);
        return f ? hydrateRow("fitType", f, subInclude, subSelect) : null;
      }
      if (relName === "size") {
        const s = table("sizeOption").find((x) => x.id === row.sizeId);
        return s ? hydrateRow("sizeOption", s, subInclude, subSelect) : null;
      }
    }
    if (modelName === "sizeMeasurement") {
      if (relName === "fit") {
        const f = table("fitType").find((x) => x.id === row.fitId);
        return f ? hydrateRow("fitType", f, subInclude, subSelect) : null;
      }
      if (relName === "size") {
        const s = table("sizeOption").find((x) => x.id === row.sizeId);
        return s ? hydrateRow("sizeOption", s, subInclude, subSelect) : null;
      }
    }
    if (modelName === "cart" && relName === "items") {
      return sortRows(
        "cartItem",
        table("cartItem").filter((i) => i.cartId === row.id && matchesWhere("cartItem", i, subWhere)),
        subOrderBy
      ).map((i) => hydrateRow("cartItem", i, subInclude, subSelect));
    }
    if (modelName === "cartItem") {
      if (relName === "product") {
        const p = table("product").find((x) => x.id === row.productId);
        return p ? hydrateRow("product", p, subInclude, subSelect) : null;
      }
      if (relName === "variant") {
        const v = table("productVariant").find((x) => x.id === row.variantId);
        return v ? hydrateRow("productVariant", v, subInclude, subSelect) : null;
      }
      if (relName === "cart") {
        const c = table("cart").find((x) => x.id === row.cartId);
        return c ? hydrateRow("cart", c, subInclude, subSelect) : null;
      }
    }
    if (modelName === "order") {
      if (relName === "items") {
        return sortRows(
          "orderItem",
          table("orderItem").filter((i) => i.orderId === row.id && matchesWhere("orderItem", i, subWhere)),
          subOrderBy
        ).map((i) => hydrateRow("orderItem", i, subInclude, subSelect));
      }
      if (relName === "statusHistory") {
        return sortRows(
          "orderStatusHistory",
          table("orderStatusHistory").filter((h) => h.orderId === row.id && matchesWhere("orderStatusHistory", h, subWhere)),
          subOrderBy
        ).map((h) => hydrateRow("orderStatusHistory", h, subInclude, subSelect));
      }
    }
    if (modelName === "orderItem") {
      if (relName === "order") {
        const o = table("order").find((x) => x.id === row.orderId);
        return o ? hydrateRow("order", o, subInclude, subSelect) : null;
      }
      if (relName === "productionJobs") {
        return sortRows(
          "productionJob",
          table("productionJob").filter((j) => j.orderItemId === row.id && matchesWhere("productionJob", j, subWhere)),
          subOrderBy
        ).map((j) => hydrateRow("productionJob", j, subInclude, subSelect));
      }
    }
    if (modelName === "productionJob") {
      if (relName === "orderItem") {
        const oi = table("orderItem").find((x) => x.id === row.orderItemId);
        return oi ? hydrateRow("orderItem", oi, subInclude, subSelect) : null;
      }
      if (relName === "artworkUpload") {
        const a = table("artworkUpload").find((x) => x.id === row.artworkUploadId);
        return a ? hydrateRow("artworkUpload", a, subInclude, subSelect) : null;
      }
    }
    if (modelName === "savedDesign") {
      if (relName === "versions") {
        return sortRows(
          "savedDesignVersion",
          table("savedDesignVersion").filter((v) => v.savedDesignId === row.id && matchesWhere("savedDesignVersion", v, subWhere)),
          subOrderBy
        ).map((v) => hydrateRow("savedDesignVersion", v, subInclude, subSelect));
      }
      if (relName === "customer") {
        const c = table("customer").find((x) => x.id === row.customerId);
        return c ? hydrateRow("customer", c, subInclude, subSelect) : null;
      }
      if (relName === "_count") {
        return {
          versions: table("savedDesignVersion").filter((v) => v.savedDesignId === row.id).length,
        };
      }
    }
    return undefined;
  };

  if (include) {
    for (const [k, v] of Object.entries(include)) {
      if (!v) continue;
      const rel = getRel(k, v);
      if (rel !== undefined) base[k] = rel;
    }
    return base;
  }

  if (select) {
    const out: Row = {};
    for (const [k, v] of Object.entries(select)) {
      if (!v) continue;
      const rel = getRel(k, v);
      out[k] = rel !== undefined ? rel : base[k];
    }
    return out;
  }

  return base;
}

function getSortValue(modelName: string, row: Row, orderSpec: Row): { val: unknown; dir: "asc" | "desc" } {
  const [key, dirOrNested] = Object.entries(orderSpec)[0] ?? [];
  if (!key) return { val: 0, dir: "asc" };
  if (dirOrNested && typeof dirOrNested === "object") {
    // Nested relation sort e.g. { fit: { sortOrder: "asc" } }
    let target: Row | undefined;
    if (modelName === "sizeMeasurement" && key === "fit") {
      target = table("fitType").find((f) => f.id === row.fitId);
    } else if (modelName === "sizeMeasurement" && key === "size") {
      target = table("sizeOption").find((s) => s.id === row.sizeId);
    }
    const [nk, nd] = Object.entries(dirOrNested)[0] ?? [];
    return { val: target?.[nk] ?? 0, dir: nd === "desc" ? "desc" : "asc" };
  }
  return { val: row[key], dir: dirOrNested === "desc" ? "desc" : "asc" };
}

function sortRows(modelName: string, rows: Row[], orderBy?: Row | Row[]): Row[] {
  if (!orderBy) return rows;
  const specs = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const sa = getSortValue(modelName, a, spec);
      const sb = getSortValue(modelName, b, spec);
      if (sa.val === sb.val) continue;
      const av = sa.val instanceof Date ? sa.val.getTime() : sa.val;
      const bv = sb.val instanceof Date ? sb.val.getTime() : sb.val;
      if (av === bv) continue;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const cmp = av < bv ? -1 : 1;
      return sa.dir === "desc" ? -cmp : cmp;
    }
    return 0;
  });
}

function createModelDelegate(modelName: string) {
  return {
    async findMany(args?: Row) {
      let rows = table(modelName).filter((r) => matchesWhere(modelName, r, args?.where as Row | undefined));
      rows = sortRows(modelName, rows, args?.orderBy as Row | Row[] | undefined);
      if (typeof args?.skip === "number") rows = rows.slice(args.skip);
      if (typeof args?.take === "number") rows = rows.slice(0, args.take);
      return rows.map((r) =>
        hydrateRow(modelName, r, args?.include as Row | undefined, args?.select as Row | undefined)
      );
    },
    async findFirst(args?: Row) {
      let rows = table(modelName).filter((r) => matchesWhere(modelName, r, args?.where as Row | undefined));
      rows = sortRows(modelName, rows, args?.orderBy as Row | Row[] | undefined);
      return rows[0]
        ? hydrateRow(modelName, rows[0], args?.include as Row | undefined, args?.select as Row | undefined)
        : null;
    },
    async findUnique(args?: Row) {
      const row = table(modelName).find((r) => matchesWhere(modelName, r, args?.where as Row | undefined));
      return row
        ? hydrateRow(modelName, row, args?.include as Row | undefined, args?.select as Row | undefined)
        : null;
    },
    async count(args?: Row) {
      return table(modelName).filter((r) => matchesWhere(modelName, r, args?.where as Row | undefined)).length;
    },
    async create(args: Row) {
      const now = new Date();
      const data = (args.data as Row | undefined) ?? {};
      const row: Row = {
        id: data.id ?? `${modelName}_${crypto.randomUUID().slice(0, 12)}`,
        createdAt: now,
        updatedAt: now,
        ...data,
      };
      table(modelName).push(row);
      return hydrateRow(modelName, row, args.include as Row | undefined, args.select as Row | undefined);
    },
    async update(args: Row) {
      const rows = table(modelName);
      const idx = rows.findIndex((r) => matchesWhere(modelName, r, args.where as Row | undefined));
      if (idx === -1) {
        throw new Error(`Record not found in ${modelName}`);
      }
      const next: Row = { ...rows[idx], updatedAt: new Date() };
      const data = (args.data as Row | undefined) ?? {};
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === "object" && "increment" in v) {
          next[k] = Number(next[k] ?? 0) + Number((v as Row).increment);
        } else if (v && typeof v === "object" && "decrement" in v) {
          next[k] = Number(next[k] ?? 0) - Number((v as Row).decrement);
        } else if (v !== undefined) {
          next[k] = v;
        }
      }
      rows[idx] = next;
      return hydrateRow(modelName, next, args.include as Row | undefined, args.select as Row | undefined);
    },
    async updateMany(args: Row) {
      const rows = table(modelName);
      const data = (args.data as Row | undefined) ?? {};
      let count = 0;
      for (let i = 0; i < rows.length; i++) {
        if (matchesWhere(modelName, rows[i], args.where as Row | undefined)) {
          rows[i] = { ...rows[i], ...data, updatedAt: new Date() };
          count++;
        }
      }
      return { count };
    },
    async upsert(args: Row) {
      const rows = table(modelName);
      const idx = rows.findIndex((r) => matchesWhere(modelName, r, args.where as Row | undefined));
      if (idx !== -1) {
        const updateData = (args.update as Row | undefined) ?? {};
        rows[idx] = { ...rows[idx], ...updateData, updatedAt: new Date() };
        return hydrateRow(modelName, rows[idx], args.include as Row | undefined, args.select as Row | undefined);
      }
      const now = new Date();
      const createData = (args.create as Row | undefined) ?? {};
      const row: Row = {
        id: createData.id ?? `${modelName}_${crypto.randomUUID().slice(0, 12)}`,
        createdAt: now,
        updatedAt: now,
        ...createData,
      };
      rows.push(row);
      return hydrateRow(modelName, row, args.include as Row | undefined, args.select as Row | undefined);
    },
    async delete(args: Row) {
      const rows = table(modelName);
      const idx = rows.findIndex((r) => matchesWhere(modelName, r, args.where as Row | undefined));
      if (idx === -1) {
        throw new Error(`Record not found in ${modelName}`);
      }
      const [removed] = rows.splice(idx, 1);
      return hydrateRow(modelName, removed, args.include as Row | undefined, args.select as Row | undefined);
    },
    async deleteMany(args?: Row) {
      const rows = table(modelName);
      const before = rows.length;
      const kept = rows.filter((r) => !matchesWhere(modelName, r, args?.where as Row | undefined));
      getStore()[modelName] = kept;
      return { count: before - kept.length };
    },
  };
}

function createMockPrismaClient(): PrismaClient {
  const delegates = new Map<string, ReturnType<typeof createModelDelegate>>();
  const proxy = new Proxy(
    {
      $queryRaw: async () => [{ "1": 1 }],
      $executeRaw: async () => 0,
      $connect: async () => {},
      $disconnect: async () => {},
      $transaction: async (input: unknown) => {
        if (typeof input === "function") {
          return (input as (tx: unknown) => unknown)(proxy);
        }
        if (Array.isArray(input)) {
          return Promise.all(input);
        }
        return input;
      },
    },
    {
      get(target, prop) {
        if (typeof prop === "string" && prop in target) {
          return (target as Row)[prop];
        }
        if (typeof prop !== "string") return undefined;
        if (!delegates.has(prop)) {
          delegates.set(prop, createModelDelegate(prop));
        }
        return delegates.get(prop);
      },
    }
  );
  return proxy as unknown as PrismaClient;
}

function isSqliteDbReady(url: string): boolean {
  if (!url.startsWith("file:")) return true;
  const rawPath = url.slice("file:".length).split("?")[0];
  if (!rawPath) return false;
  const candidates = path.isAbsolute(rawPath)
    ? [rawPath]
    : [path.resolve(process.cwd(), rawPath), path.resolve(process.cwd(), "prisma", rawPath)];
  for (const candidate of candidates) {
    try {
      const stat = fs.statSync(candidate);
      if (stat.size > 0) return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

function initPrisma(): PrismaClient {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (!url || !isSqliteDbReady(url)) {
    console.warn(
      "[AI Studio] Database not configured or empty — running with seeded in-memory mock database."
    );
    return createMockPrismaClient();
  }
  try {
    return new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  } catch {
    console.warn(
      "[AI Studio] Database client failed to initialize — running with seeded in-memory mock database."
    );
    return createMockPrismaClient();
  }
}

export const prisma = globalForPrisma.prisma ?? initPrisma();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
