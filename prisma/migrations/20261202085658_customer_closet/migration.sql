-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SavedDesign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT,
    "guestToken" TEXT,
    "shareToken" TEXT NOT NULL,
    "shareEnabled" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'DRAFT',
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "productId" TEXT,
    "productSlug" TEXT NOT NULL DEFAULT 'vybex-core-tee',
    "colorCode" TEXT NOT NULL DEFAULT 'BLK',
    "fitCode" TEXT NOT NULL DEFAULT 'REGULAR',
    "sizeCode" TEXT NOT NULL DEFAULT 'M',
    "customConfigJson" TEXT NOT NULL,
    "previewFrontUrl" TEXT,
    "previewBackUrl" TEXT,
    "activeVersionNum" INTEGER NOT NULL DEFAULT 1,
    "lastEditedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SavedDesign_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SavedDesignVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "savedDesignId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Snapshot',
    "colorCode" TEXT NOT NULL,
    "fitCode" TEXT NOT NULL,
    "sizeCode" TEXT NOT NULL,
    "customConfigJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedDesignVersion_savedDesignId_fkey" FOREIGN KEY ("savedDesignId") REFERENCES "SavedDesign" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");

-- CreateIndex
CREATE UNIQUE INDEX "SavedDesign_shareToken_key" ON "SavedDesign"("shareToken");

-- CreateIndex
CREATE INDEX "SavedDesign_customerId_lastEditedAt_idx" ON "SavedDesign"("customerId", "lastEditedAt");

-- CreateIndex
CREATE INDEX "SavedDesign_guestToken_lastEditedAt_idx" ON "SavedDesign"("guestToken", "lastEditedAt");

-- CreateIndex
CREATE INDEX "SavedDesignVersion_savedDesignId_createdAt_idx" ON "SavedDesignVersion"("savedDesignId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SavedDesignVersion_savedDesignId_versionNumber_key" ON "SavedDesignVersion"("savedDesignId", "versionNumber");
