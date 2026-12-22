export interface CachedCatalogData {
  products?: unknown[];
  designs?: unknown[];
  businessSetting?: {
    currencyCode?: string;
    currencySymbol?: string;
    dualSidePrintFeeMinor?: number;
  };
  productionSetting?: {
    dtfRollWidthCm?: number;
    rollSafeMarginCm?: number;
    maxSinglePrintHeightCm?: number;
    targetPrintDpi?: number;
    minAcceptableDpi?: number;
    recommendedDpi?: number;
    mirrorOutputForFilm?: boolean;
    frontZoneWidthCm?: number;
    frontZoneHeightCm?: number;
    backZoneWidthCm?: number;
    backZoneHeightCm?: number;
  };
}

let cachedCatalog: CachedCatalogData | null = null;
let inFlightCatalogPromise: Promise<CachedCatalogData> | null = null;

export function getCachedCatalog(): CachedCatalogData | null {
  return cachedCatalog;
}

export function fetchCatalogCached(forceRefresh = false): Promise<CachedCatalogData> {
  if (!forceRefresh && cachedCatalog) {
    return Promise.resolve(cachedCatalog);
  }
  if (!forceRefresh && inFlightCatalogPromise) {
    return inFlightCatalogPromise;
  }
  const req = fetch("/api/catalog")
    .then(async (res) => {
      const json = await res.json();
      if (!res.ok || !json?.ok || !json.data) {
        throw new Error(json?.error || "Failed to load catalog.");
      }
      cachedCatalog = json.data as CachedCatalogData;
      return cachedCatalog;
    })
    .finally(() => {
      inFlightCatalogPromise = null;
    });

  inFlightCatalogPromise = req;
  return req;
}

export function warmCatalogCache(): void {
  if (typeof window === "undefined") return;
  if (cachedCatalog || inFlightCatalogPromise) return;
  void fetchCatalogCached().catch(() => {});
}
