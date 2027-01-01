import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/logger";
import {
  STUDIO_ASSET_DELETE_ACTION,
  STUDIO_ASSET_UPSERT_ACTION,
  STUDIO_DRAFT_AUDIT_ACTION,
  STUDIO_PUBLISHED_AUDIT_ACTION,
  STUDIO_RESTORED_AUDIT_ACTION,
  buildDefaultWebsiteStudioConfig,
  collectReferencedAssetIds,
  sanitizePlainText,
  websiteStudioConfigSchema,
  type StudioAssetRecord,
  type StudioPageConfig,
  type StudioPageKey,
  type StudioPublishedVersion,
  type WebsiteStudioConfig,
} from "@/lib/website-studio";

export class WebsiteStudioError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

let studioLock: Promise<unknown> = Promise.resolve();

export async function withStudioLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = studioLock;
  let release!: () => void;
  studioLock = new Promise<void>((res) => {
    release = res;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mergeConfigWithDefaults(
  raw: Partial<WebsiteStudioConfig> | null
): WebsiteStudioConfig {
  const defaults = buildDefaultWebsiteStudioConfig();
  if (!raw) return defaults;

  const candidate: WebsiteStudioConfig = {
    schemaVersion: 1,
    designSystem: {
      ...defaults.designSystem,
      ...(raw.designSystem ?? {}),
      lightPalette: {
        ...defaults.designSystem.lightPalette,
        ...(raw.designSystem?.lightPalette ?? {}),
      },
      darkPalette: {
        ...defaults.designSystem.darkPalette,
        ...(raw.designSystem?.darkPalette ?? {}),
      },
    },
    chrome: {
      ...defaults.chrome,
      ...(raw.chrome ?? {}),
      announcement: {
        ...defaults.chrome.announcement,
        ...(raw.chrome?.announcement ?? {}),
      },
      footer: {
        ...defaults.chrome.footer,
        ...(raw.chrome?.footer ?? {}),
      },
    },
    pages: { ...defaults.pages },
  };

  if (raw.pages) {
    for (const key of Object.keys(defaults.pages) as StudioPageKey[]) {
      if (raw.pages[key]) {
        candidate.pages[key] = {
          ...defaults.pages[key],
          ...raw.pages[key],
          seo: {
            ...defaults.pages[key].seo,
            ...(raw.pages[key].seo ?? {}),
          },
          sections: Array.isArray(raw.pages[key].sections)
            ? raw.pages[key].sections
            : defaults.pages[key].sections,
        };
      }
    }
  }

  const parsed = websiteStudioConfigSchema.safeParse(candidate);
  return parsed.success ? parsed.data : defaults;
}

interface StoredDraftPayload {
  revision: number;
  config: WebsiteStudioConfig;
  savedAt: string;
  savedByEmail: string;
}

export async function getPublishedStudioVersions(): Promise<StudioPublishedVersion[]> {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { action: STUDIO_PUBLISHED_AUDIT_ACTION },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    const versions: StudioPublishedVersion[] = [];
    for (const log of logs) {
      const parsed = safeParseJson<{
        id?: string;
        version?: number;
        note?: string;
        publishedByEmail?: string;
        publishedAt?: string;
        config?: Partial<WebsiteStudioConfig>;
      }>(log.detailsJson);
      if (!parsed?.config || typeof parsed.version !== "number") continue;
      versions.push({
        id: parsed.id || log.entityId || log.id,
        version: parsed.version,
        note: parsed.note || "Published update",
        publishedByEmail: parsed.publishedByEmail || log.actorEmail || "admin",
        publishedAt: parsed.publishedAt || new Date(log.createdAt).toISOString(),
        config: mergeConfigWithDefaults(parsed.config),
      });
    }
    return versions.sort((a, b) => b.version - a.version);
  } catch {
    return [];
  }
}

/**
 * Public-safe read: returns ONLY the latest published config (or defaults).
 * Draft edits are strictly isolated and NEVER appear here.
 */
export async function getPublishedWebsiteConfig(): Promise<{
  config: WebsiteStudioConfig;
  version: number;
  publishedAt: string | null;
}> {
  const versions = await getPublishedStudioVersions();
  if (versions.length === 0) {
    return {
      config: buildDefaultWebsiteStudioConfig(),
      version: 0,
      publishedAt: null,
    };
  }
  return {
    config: versions[0].config,
    version: versions[0].version,
    publishedAt: versions[0].publishedAt,
  };
}

export async function getPublishedPageConfig(
  pageKey: StudioPageKey
): Promise<StudioPageConfig> {
  const { config } = await getPublishedWebsiteConfig();
  return config.pages[pageKey] ?? buildDefaultWebsiteStudioConfig().pages[pageKey];
}

export async function getDraftWebsiteConfig(): Promise<{
  revision: number;
  config: WebsiteStudioConfig;
  savedAt: string | null;
  savedByEmail: string | null;
  hasUnpublishedChanges: boolean;
}> {
  try {
    const [latestDraftLog, published] = await Promise.all([
      prisma.auditLog.findFirst({
        where: { action: STUDIO_DRAFT_AUDIT_ACTION },
        orderBy: { createdAt: "desc" },
      }),
      getPublishedWebsiteConfig(),
    ]);

    if (!latestDraftLog) {
      return {
        revision: 0,
        config: published.config,
        savedAt: null,
        savedByEmail: null,
        hasUnpublishedChanges: false,
      };
    }

    const parsed = safeParseJson<StoredDraftPayload>(latestDraftLog.detailsJson);
    if (!parsed?.config) {
      return {
        revision: 0,
        config: published.config,
        savedAt: null,
        savedByEmail: null,
        hasUnpublishedChanges: false,
      };
    }

    const draftCfg = mergeConfigWithDefaults(parsed.config);
    const hasUnpublishedChanges =
      JSON.stringify(draftCfg) !== JSON.stringify(published.config);

    return {
      revision: parsed.revision ?? 1,
      config: draftCfg,
      savedAt: parsed.savedAt || new Date(latestDraftLog.createdAt).toISOString(),
      savedByEmail: parsed.savedByEmail || latestDraftLog.actorEmail || null,
      hasUnpublishedChanges,
    };
  } catch {
    const defaults = buildDefaultWebsiteStudioConfig();
    return {
      revision: 0,
      config: defaults,
      savedAt: null,
      savedByEmail: null,
      hasUnpublishedChanges: false,
    };
  }
}

export async function saveWebsiteStudioDraft(params: {
  rawConfig: unknown;
  expectedRevision?: number;
  actorId: string;
  actorEmail: string;
}): Promise<{
  revision: number;
  config: WebsiteStudioConfig;
  savedAt: string;
  savedByEmail: string;
  hasUnpublishedChanges: boolean;
}> {
  return withStudioLock(async () => {
    const current = await getDraftWebsiteConfig();
    if (
      typeof params.expectedRevision === "number" &&
      params.expectedRevision !== current.revision
    ) {
      throw new WebsiteStudioError(
        "Another administrator saved a newer draft. Reload before saving to avoid overwriting their changes.",
        409
      );
    }

    const validated = websiteStudioConfigSchema.parse(params.rawConfig);
    const nextRevision = current.revision + 1;
    const savedAt = new Date().toISOString();

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_DRAFT_AUDIT_ACTION,
      entityType: "WebsiteStudioDraft",
      entityId: "default",
      details: {
        revision: nextRevision,
        config: validated,
        savedAt,
        savedByEmail: params.actorEmail,
      },
    });

    const published = await getPublishedWebsiteConfig();
    return {
      revision: nextRevision,
      config: validated,
      savedAt,
      savedByEmail: params.actorEmail,
      hasUnpublishedChanges:
        JSON.stringify(validated) !== JSON.stringify(published.config),
    };
  });
}

export async function publishWebsiteStudioConfig(params: {
  confirmPublish: boolean;
  note?: string;
  rawConfig?: unknown;
  expectedRevision?: number;
  actorId: string;
  actorEmail: string;
}): Promise<StudioPublishedVersion> {
  if (!params.confirmPublish) {
    throw new WebsiteStudioError(
      "Explicit publish confirmation is required before updating the live website.",
      400
    );
  }

  return withStudioLock(async () => {
    const draftState = await getDraftWebsiteConfig();
    const configToValidate = params.rawConfig ?? draftState.config;

    if (
      params.rawConfig &&
      typeof params.expectedRevision === "number" &&
      params.expectedRevision !== draftState.revision
    ) {
      throw new WebsiteStudioError(
        "A newer draft exists. Refresh before publishing to prevent overwriting recent edits.",
        409
      );
    }

    const validated = websiteStudioConfigSchema.parse(configToValidate);
    const existingVersions = await getPublishedStudioVersions();
    const nextVersion =
      existingVersions.length > 0 ? existingVersions[0].version + 1 : 1;
    const id = `wsv_${crypto.randomBytes(8).toString("hex")}`;
    const publishedAt = new Date().toISOString();
    const note =
      sanitizePlainText(params.note || `Published v${nextVersion}`, 200) ||
      `Published v${nextVersion}`;

    const versionRecord: StudioPublishedVersion = {
      id,
      version: nextVersion,
      note,
      publishedByEmail: params.actorEmail,
      publishedAt,
      config: validated,
    };

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_PUBLISHED_AUDIT_ACTION,
      entityType: "WebsiteStudioVersion",
      entityId: id,
      details: versionRecord as unknown as Record<string, unknown>,
    });

    // Keep draft synced to the newly published config cleanly
    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_DRAFT_AUDIT_ACTION,
      entityType: "WebsiteStudioDraft",
      entityId: "default",
      details: {
        revision: draftState.revision + 1,
        config: validated,
        savedAt: publishedAt,
        savedByEmail: params.actorEmail,
      },
    });

    return versionRecord;
  });
}

export async function restoreStudioVersionToDraft(params: {
  versionId: string;
  confirmRestore: boolean;
  actorId: string;
  actorEmail: string;
}): Promise<{
  revision: number;
  config: WebsiteStudioConfig;
  restoredFromVersion: number;
}> {
  if (!params.confirmRestore) {
    throw new WebsiteStudioError(
      "Explicit confirmation is required to restore a historical version into Draft.",
      400
    );
  }

  return withStudioLock(async () => {
    const versions = await getPublishedStudioVersions();
    const target = versions.find((v) => v.id === params.versionId);
    if (!target) {
      throw new WebsiteStudioError("Historical version not found.", 404);
    }

    const current = await getDraftWebsiteConfig();
    const nextRevision = current.revision + 1;
    const savedAt = new Date().toISOString();

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_DRAFT_AUDIT_ACTION,
      entityType: "WebsiteStudioDraft",
      entityId: "default",
      details: {
        revision: nextRevision,
        config: target.config,
        savedAt,
        savedByEmail: params.actorEmail,
      },
    });

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_RESTORED_AUDIT_ACTION,
      entityType: "WebsiteStudioVersion",
      entityId: target.id,
      details: {
        restoredFromVersion: target.version,
        draftRevision: nextRevision,
      },
    });

    return {
      revision: nextRevision,
      config: target.config,
      restoredFromVersion: target.version,
    };
  });
}

// ── Media & Asset Library (AuditLog metadata + storage.ts studio-assets bucket) ──

export async function listStudioAssets(): Promise<StudioAssetRecord[]> {
  try {
    const [upsertLogs, deleteLogs] = await Promise.all([
      prisma.auditLog.findMany({
        where: { action: STUDIO_ASSET_UPSERT_ACTION },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        where: { action: STUDIO_ASSET_DELETE_ACTION },
      }),
    ]);

    const deletedIds = new Set<string>();
    for (const log of deleteLogs) {
      const d = safeParseJson<{ id?: string }>(log.detailsJson);
      const id = d?.id || log.entityId;
      if (id) deletedIds.add(id);
    }

    const map = new Map<string, StudioAssetRecord>();
    for (const log of upsertLogs) {
      const d = safeParseJson<StudioAssetRecord>(log.detailsJson);
      if (!d?.id || deletedIds.has(d.id) || map.has(d.id)) continue;
      map.set(d.id, d);
    }
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } catch {
    return [];
  }
}

export async function getStudioAssetById(
  assetId: string
): Promise<StudioAssetRecord | null> {
  const assets = await listStudioAssets();
  return assets.find((a) => a.id === assetId) ?? null;
}

export async function recordStudioAsset(
  asset: StudioAssetRecord,
  actorId: string,
  actorEmail: string
): Promise<StudioAssetRecord> {
  await recordAuditLog({
    actorId,
    actorEmail,
    action: STUDIO_ASSET_UPSERT_ACTION,
    entityType: "WebsiteStudioAsset",
    entityId: asset.id,
    details: asset as unknown as Record<string, unknown>,
  });
  return asset;
}

export async function updateStudioAssetMeta(params: {
  assetId: string;
  altText?: string;
  folder?: string;
  focalPoint?: "center" | "top" | "bottom";
  actorId: string;
  actorEmail: string;
}): Promise<StudioAssetRecord> {
  return withStudioLock(async () => {
    const existing = await getStudioAssetById(params.assetId);
    if (!existing) {
      throw new WebsiteStudioError("Studio asset not found.", 404);
    }

    const updated: StudioAssetRecord = {
      ...existing,
      altText:
        params.altText !== undefined
          ? sanitizePlainText(params.altText, 200)
          : existing.altText,
      folder:
        params.folder !== undefined
          ? sanitizePlainText(params.folder, 60) || "general"
          : existing.folder,
      focalPoint: params.focalPoint ?? existing.focalPoint,
      updatedAt: new Date().toISOString(),
    };

    return recordStudioAsset(updated, params.actorId, params.actorEmail);
  });
}

export async function deleteStudioAsset(params: {
  assetId: string;
  force?: boolean;
  actorId: string;
  actorEmail: string;
}): Promise<boolean> {
  return withStudioLock(async () => {
    const existing = await getStudioAssetById(params.assetId);
    if (!existing) {
      throw new WebsiteStudioError("Studio asset not found.", 404);
    }

    const [published, draft] = await Promise.all([
      getPublishedWebsiteConfig(),
      getDraftWebsiteConfig(),
    ]);
    const pubRefs = collectReferencedAssetIds(published.config);
    const draftRefs = collectReferencedAssetIds(draft.config);

    if (pubRefs.has(params.assetId) && !params.force) {
      throw new WebsiteStudioError(
        "This asset is currently used on the live published website. Replace it first before removing.",
        409
      );
    }
    if (draftRefs.has(params.assetId) && !params.force) {
      throw new WebsiteStudioError(
        "This asset is referenced in your current draft. Remove its reference before deleting.",
        409
      );
    }

    await recordAuditLog({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: STUDIO_ASSET_DELETE_ACTION,
      entityType: "WebsiteStudioAsset",
      entityId: params.assetId,
      details: { id: params.assetId, filename: existing.filename },
    });

    return true;
  });
}
