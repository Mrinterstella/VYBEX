export interface FontEntry {
  name: string;
  category: string;
  weights: number[];
}

export interface FontCategory {
  category: string;
  featured?: boolean;
  fonts: string[];
  entries: FontEntry[];
}

export const THICKNESS_STEPS = ["Thin", "Light", "Regular", "Bold", "Heavy"] as const;
export type ThicknessStepLabel = (typeof THICKNESS_STEPS)[number];

/** Ideal target weight for each 0..4 thickness slider step. */
export const THICKNESS_TARGET_WEIGHTS: readonly number[] = [200, 300, 400, 700, 900];

/** Single source of truth: 20 categories × 5 Google Fonts = 100 fonts. */
export const FONT_CATALOG: FontEntry[] = [
  // 1. Dripping / horror (featured)
  { name: "Creepster", category: "Dripping / horror", weights: [400] },
  { name: "Nosifer", category: "Dripping / horror", weights: [400] },
  { name: "Eater", category: "Dripping / horror", weights: [400] },
  { name: "Butcherman", category: "Dripping / horror", weights: [400] },
  { name: "Rubik Wet Paint", category: "Dripping / horror", weights: [400] },

  // 2. Streetwear bold
  { name: "Bebas Neue", category: "Streetwear bold", weights: [400] },
  { name: "Anton", category: "Streetwear bold", weights: [400] },
  { name: "Archivo Black", category: "Streetwear bold", weights: [400] },
  { name: "League Gothic", category: "Streetwear bold", weights: [400] },
  { name: "Staatliches", category: "Streetwear bold", weights: [400] },

  // 3. Heavy block / impact
  { name: "Bowlby One", category: "Heavy block / impact", weights: [400] },
  { name: "Titan One", category: "Heavy block / impact", weights: [400] },
  { name: "Passion One", category: "Heavy block / impact", weights: [400, 700, 900] },
  { name: "Alfa Slab One", category: "Heavy block / impact", weights: [400] },
  { name: "Bungee", category: "Heavy block / impact", weights: [400] },

  // 4. Retro groovy
  { name: "Righteous", category: "Retro groovy", weights: [400] },
  { name: "Shrikhand", category: "Retro groovy", weights: [400] },
  { name: "Chango", category: "Retro groovy", weights: [400] },
  { name: "Chicle", category: "Retro groovy", weights: [400] },
  { name: "Bagel Fat One", category: "Retro groovy", weights: [400] },

  // 5. Script / signature
  { name: "Yellowtail", category: "Script / signature", weights: [400] },
  { name: "Sacramento", category: "Script / signature", weights: [400] },
  { name: "Kaushan Script", category: "Script / signature", weights: [400] },
  { name: "Satisfy", category: "Script / signature", weights: [400] },
  { name: "Great Vibes", category: "Script / signature", weights: [400] },

  // 6. Brush / marker
  { name: "Permanent Marker", category: "Brush / marker", weights: [400] },
  { name: "Caveat Brush", category: "Brush / marker", weights: [400] },
  { name: "Rock Salt", category: "Brush / marker", weights: [400] },
  { name: "Reenie Beanie", category: "Brush / marker", weights: [400] },
  { name: "Covered By Your Grace", category: "Brush / marker", weights: [400] },

  // 7. Graffiti / spray
  { name: "Rubik Spray Paint", category: "Graffiti / spray", weights: [400] },
  { name: "Sedgwick Ave Display", category: "Graffiti / spray", weights: [400] },
  { name: "Rubik Distressed", category: "Graffiti / spray", weights: [400] },
  { name: "Rubik Dirt", category: "Graffiti / spray", weights: [400] },
  { name: "Londrina Sketch", category: "Graffiti / spray", weights: [400] },

  // 8. Gothic / blackletter
  { name: "UnifrakturCook", category: "Gothic / blackletter", weights: [700] },
  { name: "UnifrakturMaguntia", category: "Gothic / blackletter", weights: [400] },
  { name: "Pirata One", category: "Gothic / blackletter", weights: [400] },
  { name: "Grenze Gotisch", category: "Gothic / blackletter", weights: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  { name: "New Rocker", category: "Gothic / blackletter", weights: [400] },

  // 9. Western / vintage poster
  { name: "Rye", category: "Western / vintage poster", weights: [400] },
  { name: "Sancreek", category: "Western / vintage poster", weights: [400] },
  { name: "Smokum", category: "Western / vintage poster", weights: [400] },
  { name: "Ewert", category: "Western / vintage poster", weights: [400] },
  { name: "Vast Shadow", category: "Western / vintage poster", weights: [400] },

  // 10. Y2K / futuristic
  { name: "Audiowide", category: "Y2K / futuristic", weights: [400] },
  { name: "Michroma", category: "Y2K / futuristic", weights: [400] },
  { name: "Syncopate", category: "Y2K / futuristic", weights: [400, 700] },
  { name: "Orbitron", category: "Y2K / futuristic", weights: [400, 500, 600, 700, 800, 900] },
  { name: "Rubik Glitch", category: "Y2K / futuristic", weights: [400] },

  // 11. Pixel / cyber
  { name: "Press Start 2P", category: "Pixel / cyber", weights: [400] },
  { name: "VT323", category: "Pixel / cyber", weights: [400] },
  { name: "Silkscreen", category: "Pixel / cyber", weights: [400, 700] },
  { name: "Pixelify Sans", category: "Pixel / cyber", weights: [400, 500, 600, 700] },
  { name: "Major Mono Display", category: "Pixel / cyber", weights: [400] },

  // 12. Military / stencil
  { name: "Black Ops One", category: "Military / stencil", weights: [400] },
  { name: "Stardos Stencil", category: "Military / stencil", weights: [400, 700] },
  { name: "Allerta Stencil", category: "Military / stencil", weights: [400] },
  { name: "Saira Stencil One", category: "Military / stencil", weights: [400] },
  { name: "Sirin Stencil", category: "Military / stencil", weights: [400] },

  // 13. Elegant serif / editorial
  { name: "Playfair Display", category: "Elegant serif / editorial", weights: [400, 500, 600, 700, 800, 900] },
  { name: "Bodoni Moda", category: "Elegant serif / editorial", weights: [400, 500, 600, 700, 800, 900] },
  { name: "Cormorant Garamond", category: "Elegant serif / editorial", weights: [300, 400, 500, 600, 700] },
  { name: "DM Serif Display", category: "Elegant serif / editorial", weights: [400] },
  { name: "Italiana", category: "Elegant serif / editorial", weights: [400] },

  // 14. Luxury fashion display
  { name: "Abril Fatface", category: "Luxury fashion display", weights: [400] },
  { name: "Gloock", category: "Luxury fashion display", weights: [400] },
  { name: "Yeseva One", category: "Luxury fashion display", weights: [400] },
  { name: "Prata", category: "Luxury fashion display", weights: [400] },
  { name: "Fraunces", category: "Luxury fashion display", weights: [100, 200, 300, 400, 500, 600, 700, 800, 900] },

  // 15. Minimal modern sans
  { name: "Syne", category: "Minimal modern sans", weights: [400, 500, 600, 700, 800] },
  { name: "Space Grotesk", category: "Minimal modern sans", weights: [300, 400, 500, 600, 700] },
  { name: "Montserrat", category: "Minimal modern sans", weights: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  { name: "Poppins", category: "Minimal modern sans", weights: [100, 200, 300, 400, 500, 600, 700, 800, 900] },
  { name: "Unbounded", category: "Minimal modern sans", weights: [200, 300, 400, 500, 600, 700, 800, 900] },

  // 16. Doodle / handwriting
  { name: "Gloria Hallelujah", category: "Doodle / handwriting", weights: [400] },
  { name: "Homemade Apple", category: "Doodle / handwriting", weights: [400] },
  { name: "Gochi Hand", category: "Doodle / handwriting", weights: [400] },
  { name: "Caveat", category: "Doodle / handwriting", weights: [400, 500, 600, 700] },
  { name: "Nothing You Could Do", category: "Doodle / handwriting", weights: [400] },

  // 17. Playful cartoon
  { name: "Bangers", category: "Playful cartoon", weights: [400] },
  { name: "Luckiest Guy", category: "Playful cartoon", weights: [400] },
  { name: "Lilita One", category: "Playful cartoon", weights: [400] },
  { name: "Chewy", category: "Playful cartoon", weights: [400] },
  { name: "Modak", category: "Playful cartoon", weights: [400] },

  // 18. Neon / inline / shadow
  { name: "Monoton", category: "Neon / inline / shadow", weights: [400] },
  { name: "Fascinate", category: "Neon / inline / shadow", weights: [400] },
  { name: "Bungee Shade", category: "Neon / inline / shadow", weights: [400] },
  { name: "Faster One", category: "Neon / inline / shadow", weights: [400] },
  { name: "Bungee Inline", category: "Neon / inline / shadow", weights: [400] },

  // 19. Art deco / geometric
  { name: "Poiret One", category: "Art deco / geometric", weights: [400] },
  { name: "Limelight", category: "Art deco / geometric", weights: [400] },
  { name: "Julius Sans One", category: "Art deco / geometric", weights: [400] },
  { name: "Gruppo", category: "Art deco / geometric", weights: [400] },
  { name: "Megrim", category: "Art deco / geometric", weights: [400] },

  // 20. Typewriter / vintage print
  { name: "Special Elite", category: "Typewriter / vintage print", weights: [400] },
  { name: "Courier Prime", category: "Typewriter / vintage print", weights: [400, 700] },
  { name: "Cutive Mono", category: "Typewriter / vintage print", weights: [400] },
  { name: "Old Standard TT", category: "Typewriter / vintage print", weights: [400, 700] },
  { name: "Libre Caslon Display", category: "Typewriter / vintage print", weights: [400] },
];

export const FONT_CATEGORIES: FontCategory[] = (() => {
  const map = new Map<string, FontEntry[]>();
  for (const entry of FONT_CATALOG) {
    const arr = map.get(entry.category);
    if (arr) arr.push(entry);
    else map.set(entry.category, [entry]);
  }
  return Array.from(map.entries()).map(([category, entries]) => ({
    category,
    featured: category === "Dripping / horror",
    fonts: entries.map((e) => e.name),
    entries,
  }));
})();

export const DEFAULT_FONT = "Space Grotesk";

export const ALL_FONTS: string[] = FONT_CATALOG.map((e) => e.name);

const FONT_ENTRY_MAP = new Map<string, FontEntry>(
  FONT_CATALOG.map((e) => [e.name.toLowerCase(), e])
);

const loadedFamilies = new Set<string>();
const loadedFamilyWeights = new Map<string, Set<number>>();
const loadedCategories = new Set<string>();
const pendingLoads = new Map<string, Promise<boolean>>();

export function getFontEntry(fontName: string): FontEntry | undefined {
  return FONT_ENTRY_MAP.get(fontName.trim().toLowerCase());
}

export function isSingleWeightFont(fontName: string): boolean {
  const entry = getFontEntry(fontName);
  return !entry || entry.weights.length <= 1;
}

export function isStepAvailable(fontName: string, step: number): boolean {
  const s = Math.max(0, Math.min(4, Math.round(step)));
  if (!isSingleWeightFont(fontName)) return true;
  // Single-weight fonts support Regular (2), Bold (3, faux), Heavy (4, faux) — disable Thin (0) & Light (1)
  return s >= 2;
}

export function snapThicknessStep(fontName: string, step: number): number {
  const clamped = Math.max(0, Math.min(4, Math.round(step)));
  if (!isStepAvailable(fontName, clamped)) return 2; // Snap to Regular
  return clamped;
}

export interface ResolvedThickness {
  step: number;
  label: ThicknessStepLabel;
  fontWeight: number;
  /** Capped faux stroke ratio (relative to fontSize px) for single-weight fonts on Bold/Heavy. */
  fauxStrokeRatio: number;
  available: boolean;
}

export function resolveFontThickness(fontName: string, step = 2): ResolvedThickness {
  const clamped = Math.max(0, Math.min(4, Math.round(step)));
  const entry = getFontEntry(fontName);
  const label = THICKNESS_STEPS[clamped];

  if (!entry || entry.weights.length <= 1) {
    const baseWeight = entry?.weights[0] ?? 400;
    const available = clamped >= 2;
    // Cap faux stroke gently so letter counters never close up
    const fauxStrokeRatio =
      clamped === 3 ? 0.022 : clamped === 4 ? 0.042 : 0;
    return {
      step: available ? clamped : 2,
      label: available ? label : "Regular",
      fontWeight: baseWeight,
      fauxStrokeRatio,
      available,
    };
  }

  const target = THICKNESS_TARGET_WEIGHTS[clamped];
  let best = entry.weights[0];
  let bestDiff = Math.abs(best - target);
  for (const w of entry.weights) {
    const d = Math.abs(w - target);
    if (d < bestDiff || (d === bestDiff && w > best)) {
      best = w;
      bestDiff = d;
    }
  }
  return {
    step: clamped,
    label,
    fontWeight: best,
    fauxStrokeRatio: 0,
    available: true,
  };
}

export function findCategoryForFont(fontName: string): string | null {
  const entry = getFontEntry(fontName);
  return entry?.category ?? null;
}

export function getGoogleFontHref(family: string, requestedWeight?: number): string {
  const entry = getFontEntry(family);
  const encoded = encodeURIComponent(family).replace(/%20/g, "+");

  if (!entry) {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }

  // If a specific weight is requested and available, include it along with all declared weights
  const uniqueWeights = Array.from(
    new Set(
      requestedWeight && entry.weights.includes(requestedWeight)
        ? [...entry.weights, requestedWeight]
        : entry.weights
    )
  ).sort((a, b) => a - b);

  if (uniqueWeights.length === 1 && uniqueWeights[0] === 400) {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }
  return `https://fonts.googleapis.com/css2?family=${encoded}:wght@${uniqueWeights.join(";")}&display=swap`;
}

/**
 * Injects one <link rel="stylesheet"> per family so a failing family never breaks others.
 */
export function loadGoogleFont(family: string, weight?: number): void {
  if (typeof document === "undefined") return;
  const clean = family.trim();
  if (!clean) return;

  const wSet = loadedFamilyWeights.get(clean) ?? new Set<number>();
  if (loadedFamilies.has(clean) && (!weight || wSet.has(weight))) return;

  const attrSel = `link[data-vybex-font="${clean.replace(/"/g, '\\"')}"]`;
  const existing = document.querySelector<HTMLLinkElement>(attrSel);
  if (existing) {
    loadedFamilies.add(clean);
    if (weight) wSet.add(weight);
    loadedFamilyWeights.set(clean, wSet);
    return;
  }

  try {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = getGoogleFontHref(clean, weight);
    link.setAttribute("data-vybex-font", clean);
    document.head.appendChild(link);
    loadedFamilies.add(clean);
    const entry = getFontEntry(clean);
    if (entry) entry.weights.forEach((w) => wSet.add(w));
    if (weight) wSet.add(weight);
    loadedFamilyWeights.set(clean, wSet);
  } catch {
    // Graceful fallback to sans-serif
  }
}

export function loadCategoryFonts(categoryName: string): void {
  if (loadedCategories.has(categoryName)) return;
  const entry = FONT_CATEGORIES.find((c) => c.category === categoryName);
  if (!entry) return;
  for (const font of entry.fonts) {
    loadGoogleFont(font);
  }
  loadedCategories.add(categoryName);
}

/** Preload just the first font of each category so category rows render in their preview face quickly. */
export function loadCategoryPreviewHeads(): void {
  for (const cat of FONT_CATEGORIES) {
    if (cat.fonts[0]) loadGoogleFont(cat.fonts[0]);
  }
}

export function getCanvasFontFamily(family: string): string {
  const clean = family.trim();
  if (!clean) return "sans-serif";
  if (clean.includes(",")) return clean;
  return `"${clean.replace(/"/g, "")}", sans-serif`;
}

/**
 * Ensures a Google Font is injected and ready for <canvas> rendering.
 * Never throws; returns false if unavailable so callers fall back to sans-serif.
 */
export function ensureFontLoaded(
  family: string,
  weight: string | number = 400,
  sizePx = 32
): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  const clean = family.trim();
  if (!clean) return Promise.resolve(false);

  const numWeight = typeof weight === "number" ? weight : parseInt(String(weight), 10) || 400;
  loadGoogleFont(clean, numWeight);

  const key = `${numWeight}:${sizePx}:${clean}`;
  const inFlight = pendingLoads.get(key);
  if (inFlight) return inFlight;

  const promise = (async () => {
    try {
      if (!document.fonts || typeof document.fonts.load !== "function") {
        return false;
      }
      const safeName = clean.replace(/"/g, "");
      const px = Math.max(12, Math.round(sizePx));
      const result = await Promise.race([
        document.fonts.load(`${numWeight} ${px}px "${safeName}"`),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2600)),
      ]);
      if (Array.isArray(result) && result.length > 0) {
        return true;
      }
      const entry = getFontEntry(clean);
      const fallbackW = entry?.weights[0] ?? 400;
      const regular = await Promise.race([
        document.fonts.load(`${fallbackW} ${px}px "${safeName}"`),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1600)),
      ]);
      return Array.isArray(regular) && regular.length > 0;
    } catch {
      return false;
    } finally {
      setTimeout(() => pendingLoads.delete(key), 250);
    }
  })();

  pendingLoads.set(key, promise);
  return promise;
}

/**
 * Verifies a loaded font actually renders distinct glyphs versus a generic fallback.
 */
export function verifyFontGlyphs(family: string, weight = 400): boolean {
  if (typeof document === "undefined") return true;
  try {
    if (document.fonts && typeof document.fonts.check === "function") {
      if (!document.fonts.check(`${weight} 24px "${family.replace(/"/g, "")}"`)) {
        return false;
      }
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;
    const sample = "MWgi019#@&";
    ctx.font = `${weight} 36px monospace`;
    const baseW = ctx.measureText(sample).width;
    ctx.font = `${weight} 36px "${family.replace(/"/g, "")}", monospace`;
    const testW = ctx.measureText(sample).width;
    return Math.abs(testW - baseW) > 0.2;
  } catch {
    return false;
  }
}
