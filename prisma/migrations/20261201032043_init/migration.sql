-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'T-Shirts',
    "fabricGsmLabel" TEXT NOT NULL DEFAULT 'TBD — Pending Fabric Confirmation (Configure in Admin)',
    "cottonCompositionLabel" TEXT NOT NULL DEFAULT 'Cotton-based (Exact % blend TBD in Admin)',
    "fabricIsPlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "basePriceMinor" INTEGER NOT NULL DEFAULT 99900,
    "priceIsPlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "customizable" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GarmentColor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "isDark" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "FitType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priceDeltaMinor" INTEGER NOT NULL DEFAULT 0,
    "silhouetteScale" REAL NOT NULL DEFAULT 1.0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "SizeOption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceDeltaMinor" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "SizeMeasurement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fitId" TEXT NOT NULL,
    "sizeId" TEXT NOT NULL,
    "chestCm" REAL NOT NULL,
    "lengthCm" REAL NOT NULL,
    "shoulderCm" REAL NOT NULL,
    "sleeveCm" REAL NOT NULL,
    "isPlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT NOT NULL DEFAULT 'Placeholder measurements — update from verified physical garment sample',
    CONSTRAINT "SizeMeasurement_fitId_fkey" FOREIGN KEY ("fitId") REFERENCES "FitType" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SizeMeasurement_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "SizeOption" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "fitId" TEXT NOT NULL,
    "sizeId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "priceOverrideMinor" INTEGER,
    "stockQty" INTEGER NOT NULL DEFAULT 100,
    "inStock" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductVariant_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "GarmentColor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductVariant_fitId_fkey" FOREIGN KEY ("fitId") REFERENCES "FitType" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductVariant_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "SizeOption" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DesignAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'image/svg+xml',
    "defaultWidthCm" REAL NOT NULL DEFAULT 24,
    "defaultHeightCm" REAL NOT NULL DEFAULT 24,
    "recommendedOn" TEXT NOT NULL DEFAULT 'both',
    "tags" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ArtworkUpload" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "previewToken" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "pixelWidth" INTEGER NOT NULL,
    "pixelHeight" INTEGER NOT NULL,
    "hasAlpha" BOOLEAN NOT NULL DEFAULT false,
    "opaqueBoxSuspected" BOOLEAN NOT NULL DEFAULT false,
    "avgLuminance" REAL,
    "rightsDeclared" BOOLEAN NOT NULL DEFAULT false,
    "rightsDeclaredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Cart" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CartItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cartId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "customConfigJson" TEXT NOT NULL,
    "frontPreviewDataUrl" TEXT,
    "backPreviewDataUrl" TEXT,
    "rightsDeclared" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CartItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CartItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reference" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL DEFAULT '',
    "shippingAddress" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'India',
    "customerNotes" TEXT NOT NULL DEFAULT '',
    "subtotalMinor" INTEGER NOT NULL,
    "shippingMinor" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "whatsappUrl" TEXT NOT NULL DEFAULT '',
    "whatsappSummary" TEXT NOT NULL DEFAULT '',
    "adminNotes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "colorCode" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "fitCode" TEXT NOT NULL,
    "fitName" TEXT NOT NULL,
    "sizeCode" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "lineTotalMinor" INTEGER NOT NULL,
    "customConfigJson" TEXT NOT NULL,
    "frontPreviewPath" TEXT,
    "backPreviewPath" TEXT,
    "hasCustomFront" BOOLEAN NOT NULL DEFAULT false,
    "hasCustomBack" BOOLEAN NOT NULL DEFAULT false,
    "rightsDeclared" BOOLEAN NOT NULL DEFAULT false,
    "rightsDeclaredAt" DATETIME,
    CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OrderStatusHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "changedBy" TEXT NOT NULL DEFAULT 'system',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderStatusHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductionJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderItemId" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "artworkUploadId" TEXT,
    "designAssetSlug" TEXT,
    "qcStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "physicalWidthCm" REAL NOT NULL,
    "physicalHeightCm" REAL NOT NULL,
    "effectiveDpi" REAL NOT NULL,
    "dpiStatus" TEXT NOT NULL,
    "hasAlpha" BOOLEAN NOT NULL DEFAULT true,
    "transparencyWarning" TEXT,
    "contrastWarning" TEXT,
    "rightsVerified" BOOLEAN NOT NULL DEFAULT false,
    "productionFilePath" TEXT,
    "productionPixelW" INTEGER,
    "productionPixelH" INTEGER,
    "rollWidthSnapshotCm" REAL NOT NULL,
    "rollBatchCode" TEXT,
    "reviewerNotes" TEXT NOT NULL DEFAULT '',
    "reviewedBy" TEXT,
    "reviewedAt" DATETIME,
    "exportedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProductionJob_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductionJob_artworkUploadId_fkey" FOREIGN KEY ("artworkUploadId") REFERENCES "ArtworkUpload" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerEnquiry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "companyName" TEXT NOT NULL DEFAULT '',
    "estimatedQty" INTEGER,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "adminNotes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BusinessSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "brandName" TEXT NOT NULL DEFAULT 'VYBEX',
    "legalEntityName" TEXT NOT NULL DEFAULT 'VYBEX Apparel (Legal Name TBD in Admin)',
    "taxIdPlaceholder" TEXT NOT NULL DEFAULT 'GST/Tax ID Pending Configuration',
    "whatsappNumber" TEXT NOT NULL DEFAULT '',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@vybex.placeholder',
    "supportPhone" TEXT NOT NULL DEFAULT 'Pending Phone Confirmation',
    "businessAddress" TEXT NOT NULL DEFAULT 'Studio Address Pending Configuration in Admin',
    "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    "currencySymbol" TEXT NOT NULL DEFAULT '₹',
    "shippingFlatMinor" INTEGER NOT NULL DEFAULT 9900,
    "freeShippingThresholdMinor" INTEGER NOT NULL DEFAULT 249900,
    "dualSidePrintFeeMinor" INTEGER NOT NULL DEFAULT 25000,
    "shippingIsPlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "paymentGatewayEnabled" BOOLEAN NOT NULL DEFAULT false,
    "paymentProviderName" TEXT NOT NULL DEFAULT 'Manual WhatsApp Confirmation (Gateway Deferred)',
    "enquiryDisclaimer" TEXT NOT NULL DEFAULT 'Pricing, garment specs, and artwork are manually confirmed via WhatsApp before final payment.',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ProductionSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "dtfRollWidthCm" REAL NOT NULL DEFAULT 58.0,
    "rollSafeMarginCm" REAL NOT NULL DEFAULT 1.5,
    "maxSinglePrintHeightCm" REAL NOT NULL DEFAULT 45.0,
    "frontZoneWidthCm" REAL NOT NULL DEFAULT 28.0,
    "frontZoneHeightCm" REAL NOT NULL DEFAULT 36.0,
    "backZoneWidthCm" REAL NOT NULL DEFAULT 30.0,
    "backZoneHeightCm" REAL NOT NULL DEFAULT 40.0,
    "targetPrintDpi" INTEGER NOT NULL DEFAULT 300,
    "minAcceptableDpi" INTEGER NOT NULL DEFAULT 150,
    "recommendedDpi" INTEGER NOT NULL DEFAULT 300,
    "mirrorOutputForFilm" BOOLEAN NOT NULL DEFAULT true,
    "blankGarmentCostMinor" INTEGER NOT NULL DEFAULT 35000,
    "dtfCostPerSqCmMinor" REAL NOT NULL DEFAULT 15.0,
    "heatPressNotes" TEXT NOT NULL DEFAULT 'TBD — Enter verified DTF film & heat-press parameters after supplier testing.',
    "settingsArePlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "actorEmail" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "detailsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "GarmentColor_code_key" ON "GarmentColor"("code");

-- CreateIndex
CREATE UNIQUE INDEX "FitType_code_key" ON "FitType"("code");

-- CreateIndex
CREATE UNIQUE INDEX "SizeOption_code_key" ON "SizeOption"("code");

-- CreateIndex
CREATE UNIQUE INDEX "SizeMeasurement_fitId_sizeId_key" ON "SizeMeasurement"("fitId", "sizeId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_productId_colorId_fitId_sizeId_key" ON "ProductVariant"("productId", "colorId", "fitId", "sizeId");

-- CreateIndex
CREATE UNIQUE INDEX "DesignAsset_slug_key" ON "DesignAsset"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ArtworkUpload_previewToken_key" ON "ArtworkUpload"("previewToken");

-- CreateIndex
CREATE INDEX "ArtworkUpload_sessionToken_idx" ON "ArtworkUpload"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "Cart_sessionToken_key" ON "Cart"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "Order_reference_key" ON "Order"("reference");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "OrderStatusHistory_orderId_idx" ON "OrderStatusHistory"("orderId");

-- CreateIndex
CREATE INDEX "ProductionJob_qcStatus_idx" ON "ProductionJob"("qcStatus");

-- CreateIndex
CREATE INDEX "ProductionJob_orderItemId_idx" ON "ProductionJob"("orderItemId");

-- CreateIndex
CREATE INDEX "CustomerEnquiry_type_status_idx" ON "CustomerEnquiry"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
