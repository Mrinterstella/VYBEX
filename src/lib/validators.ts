import { z } from "zod";
import {
  ENQUIRY_STATUSES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  QC_STATUSES,
} from "@/lib/constants";

export const sideArtworkSchema = z.object({
  sourceType: z.enum(["none", "library", "upload"]),
  designSlug: z.string().nullable(),
  designTitle: z.string().nullable(),
  designPath: z.string().nullable(),
  uploadId: z.string().nullable(),
  uploadPreviewUrl: z.string().nullable(),
  uploadFilename: z.string().nullable(),
  nativeWidthPx: z.number().positive().nullable(),
  nativeHeightPx: z.number().positive().nullable(),
  hasAlpha: z.boolean(),
  opaqueBoxSuspected: z.boolean(),
  avgLuminance: z.number().min(0).max(1).nullable(),
  xPercent: z.number().min(0).max(1),
  yPercent: z.number().min(0).max(1),
  widthCm: z.number().min(1).max(120),
  heightCm: z.number().min(1).max(150),
  rotationDeg: z.number().min(-180).max(360),
});

export const sideTextSchema = z.object({
  enabled: z.boolean(),
  text: z.string().max(120),
  fontFamily: z.string().min(1).max(80),
  fontWeight: z.number().int().min(300).max(900),
  thickness: z.number().int().min(0).max(4).optional(),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fontSizeCm: z.number().min(1).max(20),
  letterSpacingEm: z.number().min(-0.1).max(0.5),
  xPercent: z.number().min(0).max(1),
  yPercent: z.number().min(0).max(1),
  rotationDeg: z.number().min(-180).max(360),
});

export const layerCropSchema = z.object({
  x: z.number().min(0).max(0.95),
  y: z.number().min(0).max(0.95),
  w: z.number().min(0.05).max(1),
  h: z.number().min(0.05).max(1),
});

export const studioLayerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  kind: z.enum(["artwork", "sticker", "text", "design"]),
  surface: z.enum(["front", "back", "leftSleeve", "rightSleeve"]),
  xPercent: z.number().min(0).max(1),
  yPercent: z.number().min(0).max(1),
  widthCm: z.number().min(1).max(120),
  heightCm: z.number().min(1).max(150),
  defaultWidthCm: z.number().min(1).max(120).optional(),
  defaultHeightCm: z.number().min(1).max(150).optional(),
  rotationDeg: z.number().min(-180).max(360),
  visible: z.boolean(),
  locked: z.boolean(),
  flipX: z.boolean().optional(),
  flipY: z.boolean().optional(),
  groupId: z.string().max(64).nullable().optional(),
  crop: layerCropSchema.nullable().optional(),
  src: z.string().nullable().optional(),
  designSlug: z.string().nullable().optional(),
  uploadId: z.string().nullable().optional(),
  uploadFilename: z.string().nullable().optional(),
  text: z.string().max(120).optional(),
  fontFamily: z.string().max(80).optional(),
  fontWeight: z.number().int().optional(),
  thickness: z.number().int().min(0).max(4).optional(),
  colorHex: z.string().max(12).optional(),
  fontSizeCm: z.number().min(0.5).max(20).optional(),
  nativeWidthPx: z.number().positive().nullable().optional(),
  nativeHeightPx: z.number().positive().nullable().optional(),
  hasAlpha: z.boolean().optional(),
  avgLuminance: z.number().min(0).max(1).nullable().optional(),
});

export const printSideSchema = z.object({
  artwork: sideArtworkSchema,
  text: sideTextSchema,
  layers: z.array(studioLayerSchema).max(30).optional(),
});

export const customConfigSchema = z.object({
  front: printSideSchema,
  back: printSideSchema,
  leftSleeve: printSideSchema.optional(),
  rightSleeve: printSideSchema.optional(),
  rightsDeclared: z.boolean(),
  rightsDeclaredAt: z.string().nullable(),
  customerPrintNotes: z.string().max(400).default(""),
});

export const addToCartSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(200),
  customConfig: customConfigSchema,
  frontPreviewDataUrl: z.string().max(3000000).nullable().optional(),
  backPreviewDataUrl: z.string().max(3000000).nullable().optional(),
});

export const updateCartItemSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(1).max(200),
  variantId: z.string().min(1).optional(),
  customConfig: customConfigSchema.optional(),
  frontPreviewDataUrl: z.string().max(3000000).nullable().optional(),
  backPreviewDataUrl: z.string().max(3000000).nullable().optional(),
});

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(200),
});

export const customerLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(200),
});

export const savedDesignUpsertSchema = z.object({
  savedId: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(100).default("Untitled VYBEX Tee"),
  category: z.enum(["DRAFT", "COMPLETED"]).default("DRAFT"),
  isFavorite: z.boolean().optional(),
  productId: z.string().nullable().optional(),
  productSlug: z.string().min(1).max(100).default("vybex-core-tee"),
  colorCode: z.string().min(1).max(16).default("BLK"),
  fitCode: z.string().min(1).max(24).default("REGULAR"),
  sizeCode: z.string().min(1).max(12).default("M"),
  customConfig: customConfigSchema,
  previewFrontUrl: z.string().max(3000000).nullable().optional(),
  previewBackUrl: z.string().max(3000000).nullable().optional(),
  createVersionLabel: z.string().trim().max(80).optional(),
});

export const savedDesignPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  category: z.enum(["DRAFT", "COMPLETED"]).optional(),
  isFavorite: z.boolean().optional(),
  shareEnabled: z.boolean().optional(),
  colorCode: z.string().min(1).max(16).optional(),
  fitCode: z.string().min(1).max(24).optional(),
  sizeCode: z.string().min(1).max(12).optional(),
  customConfig: customConfigSchema.optional(),
  previewFrontUrl: z.string().max(3000000).nullable().optional(),
  previewBackUrl: z.string().max(3000000).nullable().optional(),
  restoreVersionId: z.string().min(1).optional(),
  renameVersionId: z.string().min(1).optional(),
  renameVersionLabel: z.string().trim().min(1).max(80).optional(),
  deleteVersionId: z.string().min(1).optional(),
  createVersionLabel: z.string().trim().max(80).optional(),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(24),
  customerEmail: z.string().trim().email().or(z.literal("")).default(""),
  shippingAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default("India"),
  customerNotes: z.string().trim().max(500).default(""),
});

export const enquirySchema = z.object({
  type: z.enum(["CONTACT", "BULK"]),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(24),
  companyName: z.string().trim().max(120).optional().default(""),
  estimatedQty: z.number().int().min(1).max(100000).nullable().optional(),
  message: z.string().trim().min(5).max(2000),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(200),
});

export const adminOrderPatchSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  subtotalMinor: z.number().int().min(0).optional(),
  shippingMinor: z.number().int().min(0).optional(),
  adminNotes: z.string().max(2000).optional(),
  statusNote: z.string().max(500).optional(),
});

export const adminProductionPatchSchema = z.object({
  jobId: z.string().min(1),
  qcStatus: z.enum(QC_STATUSES),
  reviewerNotes: z.string().max(1000).optional(),
  rollBatchCode: z.string().max(80).optional(),
});

export const adminEnquiryPatchSchema = z.object({
  enquiryId: z.string().min(1),
  status: z.enum(ENQUIRY_STATUSES),
  adminNotes: z.string().max(1500).optional(),
});

export const adminProductionKanbanMoveSchema = z.object({
  orderId: z.string().min(1),
  toStage: z.enum([
    "QUEUED",
    "ARTWORK_QC",
    "READY_TO_PRINT",
    "PRINTING",
    "HEAT_PRESS",
    "FINAL_QC",
    "PACKED",
  ]),
  note: z.string().max(400).optional(),
});

export const adminProductionStageConfigItemSchema = z.object({
  stage: z.enum([
    "QUEUED",
    "ARTWORK_QC",
    "READY_TO_PRINT",
    "PRINTING",
    "HEAT_PRESS",
    "FINAL_QC",
    "PACKED",
  ]),
  label: z.string().trim().min(2).max(40),
  description: z.string().trim().max(140),
  wipLimit: z.number().int().min(1).max(500),
  slaHours: z.number().int().min(1).max(720),
  enabled: z.boolean(),
});

export const adminProductionStagesPatchSchema = z.object({
  stages: z.array(adminProductionStageConfigItemSchema).length(7).optional(),
  dtfRollWidthCm: z.number().min(20).max(200).optional(),
  rollSafeMarginCm: z.number().min(0).max(15).optional(),
  maxSinglePrintHeightCm: z.number().min(10).max(150).optional(),
  heatPressNotes: z.string().max(1000).optional(),
});

export const adminProductionOrderPatchSchema = z.object({
  stage: z
    .enum([
      "QUEUED",
      "ARTWORK_QC",
      "READY_TO_PRINT",
      "PRINTING",
      "HEAT_PRESS",
      "FINAL_QC",
      "PACKED",
    ])
    .optional(),
  productionMethod: z
    .enum(["DTF_ROLL", "DTF_SHEET", "SCREEN_PRINT", "EMBROIDERY"])
    .optional(),
  assignedOperatorId: z.string().nullable().optional(),
  explicitOperatorChange: z.boolean().optional(),
  rollBatchCode: z.string().max(80).optional(),
  internalNotes: z.string().max(1500).optional(),
});

export const bulkQuoteLineSchema = z.object({
  color: z.enum(["black", "white"]),
  fit: z.enum(["regular", "oversized"]),
  size: z.enum(["S", "M", "L", "XL", "XXL"]),
  quantity: z.number().int().min(0).max(10000),
});

export const bulkQuoteCalculateSchema = z.object({
  lines: z.array(bulkQuoteLineSchema).max(40),
  printSides: z.enum(["FRONT_ONLY", "BACK_ONLY", "BOTH_SIDES"]).default("FRONT_ONLY"),
  productionMethod: z
    .enum(["DTF_ROLL", "DTF_SHEET", "SCREEN_PRINT", "EMBROIDERY"])
    .default("DTF_ROLL"),
  frontWidthCm: z.number().min(2).max(60).optional(),
  frontHeightCm: z.number().min(2).max(80).optional(),
  backWidthCm: z.number().min(2).max(60).optional(),
  backHeightCm: z.number().min(2).max(80).optional(),
  customerNotes: z.string().max(1000).optional().default(""),
});

export const bulkQuoteSubmitSchema = bulkQuoteCalculateSchema.extend({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(24),
  companyName: z.string().trim().max(120).optional().default(""),
});

export const adminBulkQuoteTierSchema = z.object({
  minQty: z.number().int().min(10).max(100000),
  maxQty: z.number().int().min(10).max(100000).nullable(),
  discountPercent: z.number().min(0).max(60),
  label: z.string().trim().min(2).max(60),
});

export const adminBulkQuoteTiersPatchSchema = z.object({
  tiers: z.array(adminBulkQuoteTierSchema).min(1).max(10),
});

export const inventoryItemUpsertSchema = z.object({
  id: z.string().min(1).max(80).optional(),
  sku: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may only contain letters, numbers, dashes, and underscores."),
  name: z.string().trim().min(2).max(140),
  category: z.enum(["BLANK_GARMENT", "PRODUCTION_MATERIAL", "PACKAGING"]),
  colorCode: z.string().trim().max(30).nullable().optional(),
  colorName: z.string().trim().max(40).nullable().optional(),
  fitCode: z.string().trim().max(30).nullable().optional(),
  fitName: z.string().trim().max(40).nullable().optional(),
  sizeCode: z.string().trim().max(16).nullable().optional(),
  unit: z.enum(["pcs", "meters", "ml", "kg", "rolls", "sheets", "packs"]).default("pcs"),
  initialQty: z.number().min(0).max(1000000).optional(),
  reorderThreshold: z.number().min(0).max(1000000).default(15),
  reorderQty: z.number().min(1).max(1000000).default(50),
  unitCostMinor: z.number().int().min(0).max(100000000).nullable().optional().default(null),
  supplierId: z.string().min(1).nullable().optional().default(null),
  location: z.string().trim().max(100).optional().default("Studio Storage"),
  notes: z.string().trim().max(1000).optional().default(""),
  active: z.boolean().optional(),
});

export const inventoryMetaUpdateSchema = z.object({
  itemId: z.string().min(1),
  reorderThreshold: z.number().min(0).max(1000000).optional(),
  reorderQty: z.number().min(1).max(1000000).optional(),
  unitCostMinor: z.number().int().min(0).max(100000000).nullable().optional(),
  supplierId: z.string().min(1).nullable().optional(),
  location: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
  active: z.boolean().optional(),
});

export const inventoryBulkMetaSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1).max(100),
  reorderThreshold: z.number().min(0).max(1000000).optional(),
  location: z.string().trim().max(100).optional(),
  active: z.boolean().optional(),
});

export const inventoryMovementSchema = z.object({
  itemId: z.string().min(1),
  type: z.enum([
    "INITIAL_STOCK",
    "STOCK_RECEIVED",
    "STOCK_ADD",
    "STOCK_DEDUCT",
    "MANUAL_ADJUST",
    "RESERVE",
    "RELEASE",
    "ORDER_RESERVE",
    "ORDER_CANCEL_RELEASE",
    "PRODUCTION_ALLOCATE",
    "PRODUCTION_CONSUME",
    "DAMAGED",
    "RETURNED",
    "RECONCILE",
  ]),
  quantity: z.number().finite().min(-1000000).max(1000000),
  reason: z.string().trim().min(2).max(400),
  referenceType: z.string().trim().max(40).nullable().optional(),
  referenceId: z.string().trim().max(80).nullable().optional(),
  idempotencyKey: z.string().trim().max(120).nullable().optional(),
});

export const inventorySupplierSchema = z.object({
  id: z.string().min(1).max(80).optional(),
  name: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().email().or(z.literal("")).optional().default(""),
  leadTimeDays: z.number().int().min(0).max(365).nullable().optional().default(null),
  notes: z.string().trim().max(800).optional().default(""),
  active: z.boolean().optional(),
});

export const inventoryPurchaseCreateSchema = z.object({
  supplierId: z.string().min(1).nullable().optional().default(null),
  expectedDate: z.string().max(40).nullable().optional().default(null),
  notes: z.string().trim().max(800).optional().default(""),
  lines: z
    .array(
      z.object({
        itemId: z.string().min(1),
        expectedQty: z.number().positive().max(1000000),
        unitCostMinor: z.number().int().min(0).max(100000000).nullable().optional().default(null),
      })
    )
    .min(1)
    .max(50),
});

export const inventoryPurchaseReceiveSchema = z.object({
  purchaseOrderId: z.string().min(1),
  notes: z.string().trim().max(800).optional().default(""),
  receipts: z
    .array(
      z.object({
        itemId: z.string().min(1),
        receivedQty: z.number().min(0).max(1000000),
        damagedQty: z.number().min(0).max(1000000).optional().default(0),
        unitCostMinor: z.number().int().min(0).max(100000000).nullable().optional(),
      })
    )
    .min(1)
    .max(50),
});

export const inventoryAvailabilityCheckSchema = z.object({
  lines: z.array(bulkQuoteLineSchema).max(40),
});

export const customerProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  bio: z.string().trim().max(240).optional(),
  avatarUrl: z.string().max(460000).nullable().optional(),
  creatorCreditOptIn: z.boolean().optional(),
  creatorHandle: z.string().trim().max(32).optional(),
  communicationPrefs: z
    .object({
      orderUpdates: z.boolean().optional(),
      supportReplies: z.boolean().optional(),
      bulkQuoteFollowups: z.boolean().optional(),
      studioReleases: z.boolean().optional(),
    })
    .optional(),
});

export const productReviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(10).max(2000),
  fitFeedback: z
    .enum(["RUNS_SMALL", "TRUE_TO_SIZE", "RUNS_LARGE"])
    .nullable()
    .optional(),
});

export const productReviewUpdateSchema = productReviewCreateSchema.extend({
  reviewId: z.string().min(1).max(80).optional(),
});

export const productReviewReportSchema = z.object({
  reason: z.enum(["SPAM", "INAPPROPRIATE", "MISLEADING", "OFF_TOPIC", "OTHER"]),
  note: z.string().trim().max(400).optional().default(""),
});

export const adminReviewModerationSchema = z.object({
  reviewId: z.string().min(1).max(80),
  status: z.enum(["PUBLISHED", "PENDING_MODERATION", "FLAGGED", "HIDDEN"]),
  moderationNote: z.string().trim().max(600).optional().default(""),
  clearReports: z.boolean().optional().default(false),
});

export const supportRequestCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(24),
  topic: z.enum([
    "ORDER_HELP",
    "PAYMENT_CONFIRMATION",
    "DESIGN_ARTWORK",
    "BULK_ORDER",
    "SIZING_QUALITY",
    "SHIPPING_DELIVERY",
    "RETURNS_REPLACEMENT",
    "ACCOUNT_PRIVACY",
    "OTHER",
  ]),
  orderReference: z.string().trim().max(40).nullable().optional(),
  message: z.string().trim().min(10).max(2000),
});

export const adminSupportUpdateSchema = z.object({
  enquiryId: z.string().min(1).max(80),
  status: z.enum(["NEW", "IN_REVIEW", "QUOTED", "CLOSED"]),
  adminNotes: z.string().trim().max(2000).optional().default(""),
  resolutionNote: z.string().trim().max(1000).optional().default(""),
});

export const adminAiCreateConversationSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
});

export const adminAiMessageSchema = z.object({
  prompt: z.string().trim().min(1, "Please enter a question.").max(2000),
  range: z.enum(["7d", "30d", "90d", "365d", "all"]).optional(),
});

export const adminAiActionDecisionSchema = z.object({
  decision: z.enum(["CONFIRM", "CANCEL"]),
});

export const adminAiActionProposeSchema = z.object({
  conversationId: z.string().min(1).max(80),
  actionType: z.enum([
    "CREATE_OPERATIONAL_REPORT_SNAPSHOT",
    "FLAG_LOW_STOCK_FOLLOWUP",
    "UPDATE_ENQUIRY_STATUS",
    "UPDATE_SUPPORT_STATUS",
  ]),
  targetId: z.string().min(1).max(80).optional(),
  nextStatus: z.enum(["NEW", "IN_REVIEW", "QUOTED", "CLOSED"]).optional(),
  note: z.string().trim().max(500).optional(),
});

