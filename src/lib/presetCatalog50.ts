export interface PresetDesignRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  filePath: string;
  backFilePath?: string;
  defaultWidthCm: number;
  defaultHeightCm: number;
  tags: string;
  teeColor: "black" | "white";
}

interface GraphicSeed {
  slug: string;
  title: string;
  topTag: string;
  line1: string;
  line2: string;
  category: "TYPOGRAPHY" | "GEOMETRIC" | "STREET" | "EMBLEM" | "MINIMAL";
  accent: string;
  shape: "crest" | "circle" | "diamond" | "frame" | "bars" | "wave" | "cross" | "sun";
  teeColor: "black" | "white";
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function makeGraphicSvg(seed: GraphicSeed): string {
  const fg = seed.teeColor === "black" ? "#F4F4F0" : "#14161A";
  const ink = escapeXml(seed.accent);
  let motif = "";

  switch (seed.shape) {
    case "crest":
      motif = `<polygon points="160,36 276,84 256,236 160,288 64,236 44,84" stroke="${ink}" stroke-width="8" fill="none"/>
               <polygon points="160,64 244,102 228,216 160,254 92,216 76,102" stroke="${fg}" stroke-width="3" fill="none"/>`;
      break;
    case "circle":
      motif = `<circle cx="160" cy="160" r="122" stroke="${ink}" stroke-width="8" fill="none"/>
               <circle cx="160" cy="160" r="98" stroke="${fg}" stroke-width="3" stroke-dasharray="10 8" fill="none"/>`;
      break;
    case "diamond":
      motif = `<polygon points="160,28 292,160 160,292 28,160" stroke="${ink}" stroke-width="8" fill="none"/>
               <polygon points="160,68 252,160 160,252 68,160" stroke="${fg}" stroke-width="3" fill="none"/>`;
      break;
    case "frame":
      motif = `<rect x="28" y="40" width="264" height="240" stroke="${ink}" stroke-width="8" fill="none"/>
               <rect x="44" y="56" width="232" height="208" stroke="${fg}" stroke-width="2.5" fill="none"/>`;
      break;
    case "bars":
      motif = `<rect x="48" y="52" width="224" height="16" fill="${ink}"/>
               <rect x="48" y="252" width="224" height="16" fill="${ink}"/>
               <rect x="78" y="78" width="164" height="4" fill="${fg}"/>
               <rect x="78" y="238" width="164" height="4" fill="${fg}"/>`;
      break;
    case "wave":
      motif = `<path d="M32 96 Q96 48 160 96 T288 96" stroke="${ink}" stroke-width="8" fill="none"/>
               <path d="M32 224 Q96 272 160 224 T288 224" stroke="${fg}" stroke-width="6" fill="none"/>`;
      break;
    case "cross":
      motif = `<line x1="160" y1="28" x2="160" y2="292" stroke="${fg}" stroke-width="3" stroke-opacity="0.45"/>
               <line x1="28" y1="160" x2="292" y2="160" stroke="${fg}" stroke-width="3" stroke-opacity="0.45"/>
               <circle cx="160" cy="160" r="108" stroke="${ink}" stroke-width="7" fill="none"/>`;
      break;
    case "sun":
      motif = `<circle cx="160" cy="112" r="44" fill="${ink}" fill-opacity="0.9"/>
               <rect x="34" y="128" width="252" height="6" fill="${fg}"/>
               <rect x="52" y="242" width="216" height="6" fill="${ink}"/>`;
      break;
  }

  const safeTop = escapeXml(seed.topTag);
  const safe1 = escapeXml(seed.line1);
  const safe2 = escapeXml(seed.line2);
  const l1Size = seed.line1.length > 8 ? 30 : seed.line1.length > 6 ? 36 : 44;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320" fill="none">
    ${motif}
    <text x="160" y="122" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="${ink}" letter-spacing="3">${safeTop}</text>
    <text x="160" y="172" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="${l1Size}" font-weight="900" fill="${fg}" letter-spacing="3">${safe1}</text>
    <text x="160" y="206" text-anchor="middle" font-family="monospace" font-size="15" font-weight="700" fill="${ink}" letter-spacing="2.5">${safe2}</text>
  </svg>`;
}

function makeGraphicSvgDataUrl(seed: GraphicSeed): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(makeGraphicSvg(seed))}`;
}

function makeBackGraphicSvg(seed: GraphicSeed): string {
  const fg = seed.teeColor === "black" ? "#F4F4F0" : "#14161A";
  const muted = seed.teeColor === "black" ? "#A1A1AA" : "#52525B";
  const ink = escapeXml(seed.accent);
  const safe1 = escapeXml(seed.line1);
  const safe2 = escapeXml(seed.line2);
  const safeCat = escapeXml(seed.category);
  const numMatch = seed.slug.match(/(\d+)$/);
  const codeNum = numMatch ? numMatch[1].padStart(2, "0") : "01";
  const l1Size = seed.line1.length > 7 ? 38 : 48;

  let backFrame = "";
  switch (seed.shape) {
    case "crest":
      backFrame = `<polygon points="160,26 286,78 266,306 160,364 54,306 34,78" stroke="${ink}" stroke-width="5" fill="none"/>
                   <polygon points="160,46 266,90 248,294 160,342 72,294 54,90" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.8" fill="none"/>`;
      break;
    case "circle":
      backFrame = `<circle cx="160" cy="196" r="126" stroke="${ink}" stroke-width="5" fill="none"/>
                   <circle cx="160" cy="196" r="108" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="6 8" fill="none"/>`;
      break;
    case "diamond":
      backFrame = `<polygon points="160,30 296,196 160,362 24,196" stroke="${ink}" stroke-width="5" fill="none"/>
                   <polygon points="160,64 264,196 160,328 56,196" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.5" fill="none"/>`;
      break;
    case "wave":
      backFrame = `<rect x="34" y="42" width="252" height="308" stroke="${fg}" stroke-opacity="0.28" stroke-width="1.5" fill="none"/>
                   <path d="M44 96 Q102 68 160 96 T276 96" stroke="${ink}" stroke-width="5" fill="none"/>
                   <path d="M44 298 Q102 326 160 298 T276 298" stroke="${ink}" stroke-width="5" fill="none"/>`;
      break;
    case "cross":
      backFrame = `<rect x="34" y="42" width="252" height="308" stroke="${ink}" stroke-width="4" fill="none"/>
                   <line x1="160" y1="24" x2="160" y2="368" stroke="${fg}" stroke-opacity="0.18" stroke-width="1.5"/>
                   <line x1="18" y1="196" x2="302" y2="196" stroke="${fg}" stroke-opacity="0.18" stroke-width="1.5"/>`;
      break;
    case "sun":
      backFrame = `<rect x="34" y="42" width="252" height="308" stroke="${fg}" stroke-opacity="0.3" stroke-width="1.5" fill="none"/>
                   <circle cx="160" cy="116" r="32" fill="${ink}" fill-opacity="0.9"/>
                   <line x1="48" y1="160" x2="272" y2="160" stroke="${fg}" stroke-width="2"/>`;
      break;
    case "bars":
      backFrame = `<rect x="36" y="48" width="248" height="12" fill="${ink}"/>
                   <rect x="36" y="330" width="248" height="12" fill="${ink}"/>
                   <line x1="36" y1="74" x2="284" y2="74" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.5"/>
                   <line x1="36" y1="316" x2="284" y2="316" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.5"/>`;
      break;
    default:
      backFrame = `<rect x="34" y="42" width="252" height="308" stroke="${ink}" stroke-width="4.5" fill="none"/>
                   <rect x="48" y="56" width="224" height="280" stroke="${fg}" stroke-opacity="0.3" stroke-width="1.5" fill="none"/>`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 390" width="320" height="390" fill="none">
    ${backFrame}
    <text x="160" y="92" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="${ink}" letter-spacing="3.5">VYBEX ATELIER // ${codeNum}</text>
    <text x="160" y="198" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="${l1Size}" font-weight="900" fill="${fg}" letter-spacing="3">${safe1}</text>
    <text x="160" y="228" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="${ink}" letter-spacing="3">${safe2}</text>
    <line x1="92" y1="248" x2="228" y2="248" stroke="${fg}" stroke-opacity="0.4" stroke-width="1.5"/>
    <text x="160" y="272" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="600" fill="${muted}" letter-spacing="2.5">${safeCat} SERIES · DTF 300</text>
    <g fill="${fg}" opacity="0.82">
      <rect x="116" y="286" width="3" height="16"/>
      <rect x="123" y="286" width="1.5" height="16"/>
      <rect x="128" y="286" width="5" height="16"/>
      <rect x="137" y="286" width="2" height="16"/>
      <rect x="143" y="286" width="4" height="16"/>
      <rect x="151" y="286" width="1.5" height="16"/>
      <rect x="156" y="286" width="6" height="16"/>
      <rect x="166" y="286" width="2" height="16"/>
      <rect x="172" y="286" width="4" height="16"/>
      <rect x="180" y="286" width="2" height="16"/>
      <rect x="186" y="286" width="5" height="16"/>
      <rect x="195" y="286" width="3" height="16"/>
      <rect x="201" y="286" width="2" height="16"/>
    </g>
    <text x="160" y="316" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${muted}" letter-spacing="2">VBX-BACK-${codeNum}</text>
  </svg>`;
}

function makeBackGraphicSvgDataUrl(seed: GraphicSeed): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(makeBackGraphicSvg(seed))}`;
}

const STUDIO_SEEDS: GraphicSeed[] = [
  { slug: "tokyo-drift-01", title: "Tokyo Drift 01", topTag: "EST // 2026", line1: "TOKYO", line2: "NIGHT RUN", category: "STREET", accent: "#FF5E5B", shape: "frame", teeColor: "black" },
  { slug: "arctic-mono-02", title: "Arctic Mono 02", topTag: "SERIES 02", line1: "ARCTIC", line2: "CORE LAB", category: "MINIMAL", accent: "#2563EB", shape: "circle", teeColor: "white" },
  { slug: "neon-vortex-03", title: "Neon Vortex 03", topTag: "DTF PRINT", line1: "VORTEX", line2: "STUDIO", category: "GEOMETRIC", accent: "#C8FF00", shape: "diamond", teeColor: "black" },
  { slug: "cobalt-crest-04", title: "Cobalt Crest 04", topTag: "HERITAGE", line1: "COBALT", line2: "DIVISION", category: "EMBLEM", accent: "#1D4ED8", shape: "crest", teeColor: "white" },
  { slug: "cyber-pulse-05", title: "Cyber Pulse 05", topTag: "DROP // 05", line1: "PULSE", line2: "SIGNAL", category: "TYPOGRAPHY", accent: "#FF9FFC", shape: "wave", teeColor: "black" },
  { slug: "ivory-grid-06", title: "Ivory Grid 06", topTag: "ARCHIVE", line1: "GRID", line2: "EDITION", category: "MINIMAL", accent: "#0F766E", shape: "cross", teeColor: "white" },
  { slug: "obsidian-sun-07", title: "Obsidian Sun 07", topTag: "HORIZON", line1: "SOLAR", line2: "ECLIPSE", category: "STREET", accent: "#F59E0B", shape: "sun", teeColor: "black" },
  { slug: "crimson-seal-08", title: "Crimson Seal 08", topTag: "LIMITED", line1: "APEX", line2: "OFFICIAL", category: "EMBLEM", accent: "#DC2626", shape: "circle", teeColor: "white" },
  { slug: "acid-bars-09", title: "Acid Bars 09", topTag: "ROLL 09", line1: "ACID", line2: "FORM", category: "TYPOGRAPHY", accent: "#A3E635", shape: "bars", teeColor: "black" },
  { slug: "slate-wave-10", title: "Slate Wave 10", topTag: "COASTAL", line1: "DRIFT", line2: "SOCIETY", category: "STREET", accent: "#0284C7", shape: "wave", teeColor: "white" },
  { slug: "violet-apex-11", title: "Violet Apex 11", topTag: "CAPSULE", line1: "ULTRA", line2: "VIOLET", category: "GEOMETRIC", accent: "#A855F7", shape: "diamond", teeColor: "black" },
  { slug: "obsidian-type-12", title: "Obsidian Type 12", topTag: "HEAVY 240", line1: "MONO", line2: "TYPE 12", category: "TYPOGRAPHY", accent: "#111827", shape: "frame", teeColor: "white" },
  { slug: "cyber-oni-13", title: "Cyber District 13", topTag: "SECTOR 13", line1: "NEON", line2: "DISTRICT", category: "STREET", accent: "#F43F5E", shape: "crest", teeColor: "black" },
  { slug: "emerald-core-14", title: "Emerald Core 14", topTag: "CLUB 14", line1: "CORE", line2: "SUPPLY", category: "EMBLEM", accent: "#059669", shape: "circle", teeColor: "white" },
  { slug: "chrome-echo-15", title: "Chrome Echo 15", topTag: "AUDIO LAB", line1: "ECHO", line2: "FREQ 15", category: "MINIMAL", accent: "#38BDF8", shape: "bars", teeColor: "black" },
  { slug: "noir-compass-16", title: "Noir Compass 16", topTag: "NORTH", line1: "NOMAD", line2: "ROUTE 16", category: "GEOMETRIC", accent: "#334155", shape: "cross", teeColor: "white" },
  { slug: "amber-dusk-17", title: "Amber Dusk 17", topTag: "SUNSET", line1: "DUSK", line2: "CLUB", category: "STREET", accent: "#FB923C", shape: "sun", teeColor: "black" },
  { slug: "royal-frame-18", title: "Royal Frame 18", topTag: "EDITION", line1: "ROYAL", line2: "ATELIER", category: "TYPOGRAPHY", accent: "#4338CA", shape: "frame", teeColor: "white" },
  { slug: "plasma-arc-19", title: "Plasma Arc 19", topTag: "VOLT 19", line1: "PLASMA", line2: "CHARGE", category: "GEOMETRIC", accent: "#2DD4BF", shape: "diamond", teeColor: "black" },
  { slug: "terra-seal-20", title: "Terra Seal 20", topTag: "EARTH 20", line1: "TERRA", line2: "STUDIO", category: "EMBLEM", accent: "#B45309", shape: "crest", teeColor: "white" },
  { slug: "zero-gravity-21", title: "Zero Gravity 21", topTag: "ORBIT", line1: "ZERO G", line2: "SYSTEMS", category: "STREET", accent: "#818CF8", shape: "circle", teeColor: "black" },
  { slug: "nordic-line-22", title: "Nordic Line 22", topTag: "STUDIO", line1: "NORDIC", line2: "MINIMAL", category: "MINIMAL", accent: "#0F172A", shape: "bars", teeColor: "white" },
  { slug: "hyper-loop-23", title: "Hyper Loop 23", topTag: "KINETIC", line1: "HYPER", line2: "MOTION", category: "TYPOGRAPHY", accent: "#E879F9", shape: "wave", teeColor: "black" },
  { slug: "harbor-crest-24", title: "Harbor Crest 24", topTag: "MARITIME", line1: "HARBOR", line2: "DEPT.", category: "EMBLEM", accent: "#1E40AF", shape: "crest", teeColor: "white" },
  { slug: "midnight-zen-25", title: "Midnight Zen 25", topTag: "BALANCE", line1: "ZEN", line2: "EDITION", category: "MINIMAL", accent: "#FDE047", shape: "sun", teeColor: "black" },
  { slug: "vermilion-x-26", title: "Vermilion X 26", topTag: "CROSS", line1: "VERMI", line2: "LION 26", category: "GEOMETRIC", accent: "#EA580C", shape: "cross", teeColor: "white" },
  { slug: "ghost-grid-27", title: "Ghost Grid 27", topTag: "PHANTOM", line1: "GHOST", line2: "SIGNAL", category: "STREET", accent: "#94A3B8", shape: "frame", teeColor: "black" },
  { slug: "forest-mark-28", title: "Forest Mark 28", topTag: "OUTPOST", line1: "PINE", line2: "CREW 28", category: "EMBLEM", accent: "#15803D", shape: "circle", teeColor: "white" },
  { slug: "laser-cut-29", title: "Laser Cut 29", topTag: "VECTOR", line1: "LASER", line2: "CUT 29", category: "TYPOGRAPHY", accent: "#22D3EE", shape: "diamond", teeColor: "black" },
  { slug: "obsidian-bar-30", title: "Obsidian Bar 30", topTag: "PURE 30", line1: "BLOCK", line2: "FORMAT", category: "MINIMAL", accent: "#3F3F46", shape: "bars", teeColor: "white" },
  { slug: "synth-wave-31", title: "Synth Wave 31", topTag: "FM // 88", line1: "SYNTH", line2: "ANALOG", category: "STREET", accent: "#F472B6", shape: "wave", teeColor: "black" },
  { slug: "marine-seal-32", title: "Marine Seal 32", topTag: "DEPTH", line1: "ABYSS", line2: "CLUB 32", category: "EMBLEM", accent: "#0E7490", shape: "circle", teeColor: "white" },
  { slug: "carbon-core-33", title: "Carbon Core 33", topTag: "SPEC 33", line1: "CARBON", line2: "WEAVE", category: "GEOMETRIC", accent: "#C8FF00", shape: "crest", teeColor: "black" },
  { slug: "brick-city-34", title: "Brick City 34", topTag: "METRO", line1: "URBAN", line2: "BLOCK 34", category: "STREET", accent: "#B91C1C", shape: "frame", teeColor: "white" },
  { slug: "aurora-disc-35", title: "Aurora Disc 35", topTag: "POLAR", line1: "AURORA", line2: "NORTH", category: "MINIMAL", accent: "#34D399", shape: "sun", teeColor: "black" },
  { slug: "indigo-axis-36", title: "Indigo Axis 36", topTag: "AXIS 36", line1: "INDIGO", line2: "VECTOR", category: "GEOMETRIC", accent: "#4F46E5", shape: "cross", teeColor: "white" },
  { slug: "nitro-type-37", title: "Nitro Type 37", topTag: "TURBO", line1: "NITRO", line2: "EDITION", category: "TYPOGRAPHY", accent: "#EF4444", shape: "bars", teeColor: "black" },
  { slug: "quartz-club-38", title: "Quartz Club 38", topTag: "MINERAL", line1: "QUARTZ", line2: "STUDIO", category: "MINIMAL", accent: "#6D28D9", shape: "diamond", teeColor: "white" },
  { slug: "orbit-ring-39", title: "Orbit Ring 39", topTag: "APOLLO", line1: "ORBIT", line2: "NODE 39", category: "STREET", accent: "#60A5FA", shape: "circle", teeColor: "black" },
  { slug: "summit-peak-40", title: "Summit Peak 40", topTag: "ALPINE", line1: "SUMMIT", line2: "CAMP 40", category: "EMBLEM", accent: "#047857", shape: "crest", teeColor: "white" },
  { slug: "flare-zone-41", title: "Flare Zone 41", topTag: "IGNITE", line1: "FLARE", line2: "ZONE 41", category: "STREET", accent: "#FACC15", shape: "sun", teeColor: "black" },
  { slug: "metro-wave-42", title: "Metro Wave 42", topTag: "TRANSIT", line1: "METRO", line2: "LINE 42", category: "TYPOGRAPHY", accent: "#0369A1", shape: "wave", teeColor: "white" },
  { slug: "void-matrix-43", title: "Void Matrix 43", topTag: "BINARY", line1: "MATRIX", line2: "VOID 43", category: "GEOMETRIC", accent: "#C084FC", shape: "cross", teeColor: "black" },
  { slug: "canvas-tag-44", title: "Canvas Tag 44", topTag: "DRAFT 44", line1: "STUDIO", line2: "ORIGINAL", category: "MINIMAL", accent: "#18181B", shape: "frame", teeColor: "white" },
  { slug: "static-heat-45", title: "Static Heat 45", topTag: "NOISE", line1: "STATIC", line2: "HEAT 45", category: "TYPOGRAPHY", accent: "#FB7185", shape: "bars", teeColor: "black" },
  { slug: "ocean-line-46", title: "Ocean Line 46", topTag: "PACIFIC", line1: "PACIFIC", line2: "COAST", category: "STREET", accent: "#1D4ED8", shape: "wave", teeColor: "white" },
  { slug: "prism-edge-47", title: "Prism Edge 47", topTag: "OPTIC", line1: "PRISM", line2: "EDGE 47", category: "GEOMETRIC", accent: "#2DD4BF", shape: "diamond", teeColor: "black" },
  { slug: "amber-crest-48", title: "Amber Crest 48", topTag: "CLASSIC", line1: "VYBEX", line2: "CLUB 48", category: "EMBLEM", accent: "#D97706", shape: "crest", teeColor: "white" },
  { slug: "obsidian-fin-49", title: "Obsidian Fin 49", topTag: "EDITION", line1: "NOIR", line2: "CAPSULE", category: "MINIMAL", accent: "#F5F5F5", shape: "circle", teeColor: "black" },
  { slug: "signature-50", title: "Signature 50", topTag: "SERIES 50", line1: "VYBEX", line2: "EDITION", category: "TYPOGRAPHY", accent: "#7C3AED", shape: "frame", teeColor: "white" },
];

export function buildPresetCatalog50(
  dbDesigns: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    description: string;
    filePath: string;
    defaultWidthCm: number;
    defaultHeightCm: number;
    tags: string;
  }>,
  options?: { useApiUrls?: boolean }
): PresetDesignRecord[] {
  const fromDb: PresetDesignRecord[] = dbDesigns.map((d, idx) => ({
    ...d,
    teeColor: idx % 2 === 0 ? "black" : "white",
  }));

  const usedSlugs = new Set(fromDb.map((d) => d.slug));
  const generated: PresetDesignRecord[] = [];
  const useApiUrls = Boolean(options?.useApiUrls);

  for (const seed of STUDIO_SEEDS) {
    if (fromDb.length + generated.length >= 50) break;
    if (usedSlugs.has(seed.slug)) continue;
    generated.push({
      id: `studio_${seed.slug}`,
      slug: seed.slug,
      title: seed.title,
      category: seed.category,
      description: `Ready-to-print studio graphic (${seed.title}) tailored for crisp DTF transfer on ${seed.teeColor.toUpperCase()} cotton.`,
      filePath: useApiUrls
        ? `/api/presets/${encodeURIComponent(seed.slug)}`
        : makeGraphicSvgDataUrl(seed),
      backFilePath: useApiUrls
        ? `/api/presets/${encodeURIComponent(seed.slug)}?side=back`
        : makeBackGraphicSvgDataUrl(seed),
      defaultWidthCm: 20,
      defaultHeightCm: 20,
      tags: `${seed.category.toLowerCase()}, ${seed.teeColor}`,
      teeColor: seed.teeColor,
    });
  }

  return [...fromDb, ...generated].slice(0, 50);
}

const STUDIO_SEED_BY_SLUG = new Map(STUDIO_SEEDS.map((seed) => [seed.slug, seed]));

export function renderPresetSvgBySlug(slug: string): string | null {
  const seed = STUDIO_SEED_BY_SLUG.get(slug);
  if (!seed) return null;
  return makeGraphicSvg(seed);
}

export function renderPresetBackSvgBySlug(slug: string): string | null {
  const seed = STUDIO_SEED_BY_SLUG.get(slug);
  if (!seed) return null;
  return makeBackGraphicSvg(seed);
}
