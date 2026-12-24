# VYBEX Database Documentation

## 1. Schema Overview (`prisma/schema.prisma`)

All relational models live in `prisma/schema.prisma`. String-based enum constants are validated at the application layer (`src/lib/constants.ts` and Zod schemas) so the exact same schema runs seamlessly on **SQLite** (development) and **PostgreSQL** (production).

### Core Entities

- **Catalog & Configurability**
  - `Product`: Base garment offerings (`slug`, `name`, `description`, `fabricGsmLabel`, `cottonCompositionLabel`, `fabricIsPlaceholder`, `basePriceMinor`, `priceIsPlaceholder`, `active`, `featured`).
  - `GarmentColor`: Configurable colors (`black`, `white`, hex codes, contrast reference luminance).
  - `FitType`: Configurable fits (`regular`, `oversized`, silhouette multipliers, base price delta).
  - `SizeOption`: Sizes (`S`, `M`, `L`, `XL`, `XXL`, sort order, optional surcharge).
  - `SizeMeasurement`: Per `(fitId, sizeId)` garment dimensions (`chestCm`, `lengthCm`, `shoulderCm`, `sleeveCm`, `isPlaceholder`).
  - `ProductVariant`: Concrete SKU matrix `(productId, colorId, fitId, sizeId)` with `sku`, `stockQty`, `inStock`, and optional `priceOverrideMinor`.
- **Design Library & Customer Artwork**
  - `DesignAsset`: Built-in VYBEX artworks (`slug`, `title`, `category`, `filePath`, `defaultWidthCm`, `defaultHeightCm`, `recommendedOnColors`, `active`, `featured`).
  - `ArtworkUpload`: Preserved customer-uploaded originals (`storagePath`, `originalFilename`, `mimeType`, `byteSize`, `pixelWidth`, `pixelHeight`, `hasAlpha`, `alphaEdgeOpaque`, `sessionToken`, `rightsDeclared`).
- **Cart & Orders**
  - `Cart` & `CartItem`: Cookie-backed persistent cart holding selected variant + full front/back customization layers JSON + preview snapshots + rights confirmation.
  - `Order`: Unique `reference` (`VYBEX-YYYYMMDD-XXXX`), customer contact & shipping address, subtotal/shipping/total in minor units, `status` (`RECEIVED`, `CONFIRMED`, `PRINTING`, `READY`, `SHIPPED`, `DELIVERED`), `paymentStatus`, `whatsappPayload`.
  - `OrderItem`: Immutable snapshot of variant, fit, size, color, unit price, quantity, front/back placement JSON, customer preview paths, and production metadata.
  - `OrderStatusHistory`: Timestamped audit trail of every status transition and admin note.
- **DTF Production & Quality Control**
  - `ProductionJob`: One per customized `OrderItem` (front and/or back). Stores QC status (`PENDING_REVIEW`, `APPROVED`, `NEEDS_REVISION`, `REJECTED`, `EXPORTED_FOR_PRINT`), computed `effectiveDpi`, `dpiStatus`, `transparencyWarning`, `contrastWarning`, `physicalWidthCm`, `physicalHeightCm`, `productionFilePath`, `rollBatchNote`, and reviewer notes.
  - `ProductionSetting`: Singleton row configuring `dtfRollWidthCm`, `rollMarginCm`, `maxSinglePrintHeightCm`, `targetPrintDpi`, `minAcceptableDpi`, `recommendedDpi`, `mirrorOutputForFilm`, `unitCostPerSqCmMinor`, `blankGarmentCostMinor`, `heatPressNotes`, `settingsArePlaceholder`.
- **Customer Accounts, My Closet & Version History**
  - `Customer`: Optional storefront customer accounts (`email`, `name`, `passwordHash`, `active`, `lastLoginAt`).
  - `SavedDesign`: Persists customer or guest closet designs (`customerId`, `guestToken`, `shareToken`, `shareEnabled`, `name`, `category`: `DRAFT` | `COMPLETED`, `isFavorite`, `productId`, `productSlug`, `colorCode`, `fitCode`, `sizeCode`, `customConfigJson`, `previewFrontUrl`, `previewBackUrl`, `activeVersionNum`, `lastEditedAt`).
  - `SavedDesignVersion`: Immutable named snapshots tied to `SavedDesign` (`versionNumber`, `label`, `colorCode`, `fitCode`, `sizeCode`, `customConfigJson`) enabling restore, rename, and delete.
- **Enquiries, Settings, Auth & Audit**
  - `CustomerEnquiry`: Persistent contact & bulk order submissions (`type`: `CONTACT` | `BULK`, status tracking, admin notes).
  - `BusinessSetting`: Singleton row for brand name, legal business name, GST/tax ID placeholder, WhatsApp phone number, support email, address, currency (`INR` default / configurable), shipping flat fee & free-shipping threshold, and `paymentGatewayEnabled`.
  - `AdminUser` & `AuditLog`: Role-based admin accounts (`SUPER_ADMIN`, `ADMIN`, `PRODUCTION_MANAGER`) with scrypt password hashes and security/admin action logs.

---

## 2. Migrations & Backups

### Running Migrations
```bash
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### Switching to PostgreSQL in Production
1. Update `provider = "postgresql"` in `prisma/schema.prisma`.
2. Point `DATABASE_URL` in `.env` to your PostgreSQL connection string.
3. Run `npx prisma migrate deploy`.

### Database Backup Procedure
Run the built-in backup script:
```bash
npm run backup:db
```
For SQLite, `scripts/backup-db.mjs` copies `prisma/dev.db` with timestamping into `storage/backups/`. In PostgreSQL production, schedule automated `pg_dump` snapshots plus private `storage/private/` volume backups.
