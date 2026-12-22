"use client";

export interface SavedPresetLayer {
  id: string;
  kind: "design" | "sticker" | "text";
  surface: "front" | "back";
  name: string;
  src?: string;
  text?: string;
  fontFamily?: string;
  thickness?: number;
  colorHex?: string;
  widthCm: number;
  heightCm: number;
  xPercent: number;
  yPercent: number;
  rotationDeg: number;
}

export interface SavedClosetPreset {
  id: string;
  presetId: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  thumbnail: string;
  teeColor: "black" | "white";
  fit: "regular" | "oversized";
  front: SavedPresetLayer[];
  back: SavedPresetLayer[];
  savedAt: string;
  source: "preset" | "custom";
}

export interface LikedClosetPreset {
  presetId: string;
  slug: string;
  title: string;
  category: string;
  thumbnail: string;
  teeColor: "black" | "white";
  fit: "regular" | "oversized";
  likedAt: string;
}

export const SAVED_PRESETS_KEY = "vybex_saved_presets_v1";
export const LIKED_PRESETS_KEY = "vybex_liked_presets_v1";
export const CLOSET_STORE_EVENT = "vybex:closet-store-change";

function emitStoreChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CLOSET_STORE_EVENT));
}

function safeParseArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function getSavedPresets(): SavedClosetPreset[] {
  if (typeof window === "undefined") return [];
  return safeParseArray<SavedClosetPreset>(window.localStorage.getItem(SAVED_PRESETS_KEY));
}

export function isPresetSaved(presetIdOrSlug: string): boolean {
  const list = getSavedPresets();
  return list.some(
    (item) => item.presetId === presetIdOrSlug || item.slug === presetIdOrSlug
  );
}

export function toggleSavedPreset(
  entry: Omit<SavedClosetPreset, "id" | "savedAt" | "source">
): { saved: boolean; items: SavedClosetPreset[] } {
  if (typeof window === "undefined") return { saved: false, items: [] };
  const current = getSavedPresets();
  const existsIdx = current.findIndex(
    (item) => item.presetId === entry.presetId || item.slug === entry.slug
  );
  let next: SavedClosetPreset[];
  let saved = false;
  if (existsIdx >= 0) {
    next = current.filter((_, i) => i !== existsIdx);
    saved = false;
  } else {
    const newItem: SavedClosetPreset = {
      ...entry,
      id: `preset_${entry.presetId}`,
      savedAt: new Date().toISOString(),
      source: "preset",
    };
    next = [newItem, ...current];
    saved = true;
  }
  try {
    window.localStorage.setItem(SAVED_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  emitStoreChange();
  return { saved, items: next };
}

export function removeSavedPreset(presetIdOrSlug: string): SavedClosetPreset[] {
  if (typeof window === "undefined") return [];
  const next = getSavedPresets().filter(
    (item) => item.presetId !== presetIdOrSlug && item.slug !== presetIdOrSlug
  );
  try {
    window.localStorage.setItem(SAVED_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  emitStoreChange();
  return next;
}

export function getLikedPresets(): LikedClosetPreset[] {
  if (typeof window === "undefined") return [];
  return safeParseArray<LikedClosetPreset>(window.localStorage.getItem(LIKED_PRESETS_KEY));
}

export function toggleLikedPreset(
  entry: Omit<LikedClosetPreset, "likedAt">
): { liked: boolean; items: LikedClosetPreset[] } {
  if (typeof window === "undefined") return { liked: false, items: [] };
  const current = getLikedPresets();
  const existsIdx = current.findIndex(
    (item) => item.presetId === entry.presetId || item.slug === entry.slug
  );
  let next: LikedClosetPreset[];
  let liked = false;
  if (existsIdx >= 0) {
    next = current.filter((_, i) => i !== existsIdx);
    liked = false;
  } else {
    next = [{ ...entry, likedAt: new Date().toISOString() }, ...current];
    liked = true;
  }
  try {
    window.localStorage.setItem(LIKED_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  emitStoreChange();
  return { liked, items: next };
}

export function removeLikedPreset(presetIdOrSlug: string): LikedClosetPreset[] {
  if (typeof window === "undefined") return [];
  const next = getLikedPresets().filter(
    (item) => item.presetId !== presetIdOrSlug && item.slug !== presetIdOrSlug
  );
  try {
    window.localStorage.setItem(LIKED_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  emitStoreChange();
  return next;
}

export function subscribeClosetStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === SAVED_PRESETS_KEY || e.key === LIKED_PRESETS_KEY) {
      callback();
    }
  };
  const onLocal = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CLOSET_STORE_EVENT, onLocal);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CLOSET_STORE_EVENT, onLocal);
  };
}
