"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  Group,
  Heart,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Minimize2,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Share2,
  ShoppingBag,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Upload,
} from "lucide-react";
import {
  DEFAULT_DTF_SETTINGS,
  evaluateSideQuality,
  type DtfRollSettingsSnapshot,
} from "@/lib/dtf-client";
import {
  DEFAULT_FONT,
  loadGoogleFont,
  resolveFontThickness,
} from "@/lib/fonts";
import FontMenu from "@/components/studio/FontMenu";
import ThicknessControl from "@/components/studio/ThicknessControl";
import {
  createDefaultCustomConfig,
  type StudioLayerItem,
  type TShirtCustomConfig,
} from "@/lib/types";
import { calculateUnitPriceMinor } from "@/lib/pricing";
import {
  buildConfigFromLayers,
  extractLayersFromConfig,
  uid,
} from "@/lib/studio-layers";
import { useCart } from "@/components/CartProvider";
import { usePutInBag } from "@/components/cart/PutInBagProvider";
import {
  RealisticTeeStudio,
  type GarmentVisualMode,
} from "@/components/garment/RealisticTeeStudio";
import { Continuous3DStudioStage } from "@/components/three/Continuous3DStudioStage";
import {
  clampLayerCenter,
  type GarmentAnglePreset,
} from "@/components/three/Continuous3DStudioGarment";
import { normalizeTeeColorCode } from "@/components/three/TShirtModel";
import { STUDIO_DRAFT_KEY, type StudioReviewDraft } from "@/lib/studio-draft";
import { fetchCatalogCached, getCachedCatalog } from "@/lib/catalogCache";
import { buildPresetCatalog50 } from "@/lib/presetCatalog50";

interface DesignAsset {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  filePath: string;
  defaultWidthCm: number;
  defaultHeightCm: number;
  recommendedOn: string;
  tags: string;
}

interface ProductVariant {
  id: string;
  sku: string;
  priceOverrideMinor: number | null;
  stockQty: number;
  inStock: boolean;
  color: { id: string; code: string; name: string; hex: string; isDark: boolean };
  fit: { id: string; code: string; name: string; description: string; priceDeltaMinor: number };
  size: { id: string; code: string; name: string; priceDeltaMinor: number };
}

interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  basePriceMinor: number;
  priceIsPlaceholder: boolean;
  variants: ProductVariant[];
}

const PRE_DESIGNED_CATEGORIES = [
  "All",
  "Graphic designs",
  "Typography",
  "Minimalist",
  "Streetwear",
  "Abstract",
  "Artistic illustrations",
  "Vintage-inspired",
  "Trend-based",
];

const STUDIO_STICKERS: Array<{ id: string; title: string; svg: string }> = [
  {
    id: "sticker-vybex-core",
    title: "Telemetry",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" fill="none" stroke="#C8FF00" stroke-width="4"/><text x="60" y="58" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-weight="bold" font-size="22">VYBEX</text><text x="60" y="80" text-anchor="middle" fill="#C8FF00" font-family="monospace" font-size="11">STUDIO // 01</text></svg>`,
  },
  {
    id: "sticker-crosshair",
    title: "Crosshair",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#D4D7DF" stroke-width="3"/><line x1="60" y1="6" x2="60" y2="114" stroke="#C8FF00" stroke-width="2"/><line x1="6" y1="60" x2="114" y2="60" stroke="#C8FF00" stroke-width="2"/><circle cx="60" cy="60" r="10" fill="#C8FF00"/></svg>`,
  },
  {
    id: "sticker-meridian",
    title: "Meridian",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="#FFFFFF" stroke-width="3"/><ellipse cx="60" cy="60" rx="22" ry="46" fill="none" stroke="#C8FF00" stroke-width="2.5"/><line x1="14" y1="60" x2="106" y2="60" stroke="#FFFFFF" stroke-width="2"/></svg>`,
  },
  {
    id: "sticker-starburst",
    title: "Starburst",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><polygon points="60,8 71,44 109,44 78,66 90,104 60,81 30,104 42,66 11,44 49,44" fill="#C8FF00"/><circle cx="60" cy="60" r="11" fill="#0A0A0C"/></svg>`,
  },
  {
    id: "sticker-bolt",
    title: "Voltage",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><polygon points="70,8 22,68 56,68 48,112 98,50 64,50" fill="#7FD1C2" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "sticker-chrome-heart",
    title: "Heart",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M60 100 C22 72 12 52 12 36 A24 24 0 0 1 60 28 A24 24 0 0 1 108 36 C108 52 98 72 60 100 Z" fill="none" stroke="#F43F5E" stroke-width="6"/><path d="M60 88 C32 67 24 52 24 38 A14 14 0 0 1 52 34 L60 44 L68 34 A14 14 0 0 1 96 38 C96 52 88 67 60 88 Z" fill="#F43F5E"/></svg>`,
  },
  {
    id: "sticker-flame",
    title: "Flame",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M62 10 C78 32 96 48 92 74 C90 94 76 108 60 108 C42 108 26 94 26 74 C26 56 38 44 46 34 C46 46 54 50 54 50 C52 36 56 20 62 10 Z" fill="#F97316"/><path d="M60 48 C68 60 76 68 74 82 C72 92 66 98 60 98 C52 98 46 92 46 82 C46 70 54 62 60 48 Z" fill="#FDE047"/></svg>`,
  },
  {
    id: "sticker-smile",
    title: "Acid Smile",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="#C8FF00"/><circle cx="43" cy="48" r="6" fill="#0A0A0C"/><circle cx="77" cy="48" r="6" fill="#0A0A0C"/><path d="M34 68 Q60 94 86 68" fill="none" stroke="#0A0A0C" stroke-width="6" stroke-linecap="round"/></svg>`,
  },
  {
    id: "sticker-skull",
    title: "Cyber Skull",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M60 14 C32 14 20 34 20 56 C20 72 28 80 38 86 L38 102 L82 102 L82 86 C92 80 100 72 100 56 C100 34 88 14 60 14 Z" fill="#FFFFFF"/><circle cx="44" cy="56" r="11" fill="#0A0A0C"/><circle cx="76" cy="56" r="11" fill="#0A0A0C"/><polygon points="60,68 53,80 67,80" fill="#0A0A0C"/><line x1="50" y1="90" x2="50" y2="102" stroke="#0A0A0C" stroke-width="4"/><line x1="60" y1="90" x2="60" y2="102" stroke="#0A0A0C" stroke-width="4"/><line x1="70" y1="90" x2="70" y2="102" stroke="#0A0A0C" stroke-width="4"/></svg>`,
  },
  {
    id: "sticker-diamond",
    title: "Prism",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><polygon points="60,10 108,46 60,110 12,46" fill="none" stroke="#7FD1C2" stroke-width="5"/><polyline points="12,46 60,58 108,46" fill="none" stroke="#FFFFFF" stroke-width="3"/><line x1="60" y1="10" x2="60" y2="110" stroke="#7FD1C2" stroke-width="3"/></svg>`,
  },
  {
    id: "sticker-barcode",
    title: "Barcode",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><rect x="10" y="28" width="100" height="64" fill="#FFFFFF"/><g fill="#0A0A0C"><rect x="18" y="36" width="5" height="40"/><rect x="26" y="36" width="2" height="40"/><rect x="32" y="36" width="7" height="40"/><rect x="44" y="36" width="3" height="40"/><rect x="51" y="36" width="6" height="40"/><rect x="61" y="36" width="2" height="40"/><rect x="68" y="36" width="8" height="40"/><rect x="81" y="36" width="3" height="40"/><rect x="88" y="36" width="5" height="40"/><rect x="97" y="36" width="5" height="40"/></g><text x="60" y="87" text-anchor="middle" fill="#0A0A0C" font-family="monospace" font-size="9" font-weight="bold">VBX-001</text></svg>`,
  },
  {
    id: "sticker-moon",
    title: "Crescent",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M74 16 A46 46 0 1 0 104 82 A36 36 0 1 1 74 16 Z" fill="#E0F2FE"/><circle cx="84" cy="34" r="5" fill="#C8FF00"/><circle cx="96" cy="52" r="3" fill="#FFFFFF"/></svg>`,
  },
  {
    id: "sticker-crown",
    title: "Crown",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><polygon points="14,88 22,34 46,60 60,24 74,60 98,34 106,88" fill="#FACC15" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/><rect x="14" y="92" width="92" height="10" rx="4" fill="#FACC15"/></svg>`,
  },
  {
    id: "sticker-sparkle",
    title: "Y2K Star",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M60 6 Q64 56 114 60 Q64 64 60 114 Q56 64 6 60 Q56 56 60 6 Z" fill="#FFFFFF"/><path d="M90 14 Q92 26 104 28 Q92 30 90 42 Q88 30 76 28 Q88 26 90 14 Z" fill="#C8FF00"/></svg>`,
  },
  {
    id: "sticker-peace",
    title: "Peace",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="#FFFFFF" stroke-width="6"/><line x1="60" y1="14" x2="60" y2="106" stroke="#FFFFFF" stroke-width="6"/><line x1="60" y1="60" x2="28" y2="92" stroke="#FFFFFF" stroke-width="6"/><line x1="60" y1="60" x2="92" y2="92" stroke="#FFFFFF" stroke-width="6"/></svg>`,
  },
  {
    id: "sticker-wings",
    title: "Wings",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><path d="M60 72 C42 40 20 34 6 38 C16 48 18 54 14 60 C28 58 32 64 26 70 C40 68 46 76 60 88 Z" fill="#7FD1C2"/><path d="M60 72 C78 40 100 34 114 38 C104 48 102 54 106 60 C92 58 88 64 94 70 C80 68 74 76 60 88 Z" fill="#7FD1C2"/><circle cx="60" cy="66" r="10" fill="#FFFFFF"/></svg>`,
  },
  {
    id: "sticker-orbit",
    title: "Orbit",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><circle cx="60" cy="60" r="18" fill="#C8FF00"/><ellipse cx="60" cy="60" rx="50" ry="18" transform="rotate(-24 60 60)" fill="none" stroke="#FFFFFF" stroke-width="4"/><circle cx="102" cy="40" r="6" fill="#7FD1C2"/></svg>`,
  },
  {
    id: "sticker-check",
    title: "Race Flag",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><rect x="12" y="28" width="96" height="64" fill="#0A0A0C" stroke="#FFFFFF" stroke-width="4"/><g fill="#FFFFFF"><rect x="12" y="28" width="24" height="21"/><rect x="60" y="28" width="24" height="21"/><rect x="36" y="49" width="24" height="21"/><rect x="84" y="49" width="24" height="21"/><rect x="12" y="70" width="24" height="22"/><rect x="60" y="70" width="24" height="22"/></g></svg>`,
  },
  {
    id: "sticker-wave",
    title: "Soundwave",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><g stroke="#7FD1C2" stroke-width="7" stroke-linecap="round"><line x1="16" y1="50" x2="16" y2="70"/><line x1="30" y1="34" x2="30" y2="86"/><line x1="45" y1="20" x2="45" y2="100"/><line x1="60" y1="38" x2="60" y2="82"/><line x1="75" y1="24" x2="75" y2="96"/><line x1="90" y1="40" x2="90" y2="80"/><line x1="104" y1="52" x2="104" y2="68"/></g></svg>`,
  },
  {
    id: "sticker-angel",
    title: "Halo",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" viewBox="0 0 120 120"><ellipse cx="60" cy="40" rx="44" ry="15" fill="none" stroke="#FDE047" stroke-width="7"/><text x="60" y="88" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="900" font-size="22" letter-spacing="4">HALO</text></svg>`,
  },
];

const TEXT_COLOR_SWATCHES: Array<{ hex: string; label: string; dark?: boolean }> = [
  { hex: "#C8FF00", label: "Neon Lime" },
  { hex: "#14532D", label: "Dark Green", dark: true },
  { hex: "#10B981", label: "Emerald" },
  { hex: "#7FD1C2", label: "Mint" },
  { hex: "#FFFFFF", label: "White" },
  { hex: "#0A0A0C", label: "Black", dark: true },
  { hex: "#1E293B", label: "Slate", dark: true },
  { hex: "#F43F5E", label: "Crimson" },
  { hex: "#F97316", label: "Orange" },
  { hex: "#FACC15", label: "Yellow" },
  { hex: "#38BDF8", label: "Sky" },
  { hex: "#A855F7", label: "Violet" },
];

type StudioView = "front" | "back";

function getDefaultPlacement(
  surface: "front" | "back",
  kind: "sticker" | "text" | "design"
): { xPercent: number; yPercent: number } {
  if (surface === "back") {
    // Upper-back zone near the collar (between shoulder blades)
    return kind === "text"
      ? { xPercent: 0.5, yPercent: 0.38 }
      : { xPercent: 0.5, yPercent: 0.22 };
  }
  // Front chest zone
  return kind === "text"
    ? { xPercent: 0.5, yPercent: 0.68 }
    : { xPercent: 0.5, yPercent: 0.44 };
}

export default function CustomizerCanvas({
  initialProductSlug,
  initialColorCode,
  initialFitCode,
  initialSizeCode,
}: {
  initialProductSlug?: string;
  initialColorCode?: string;
  initialFitCode?: string;
  initialSizeCode?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart, addToBag, updateItem } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captureThumbRef = useRef<(() => string | null) | null>(null);
  const handleCaptureReady = useCallback((fn: (() => string | null) | null) => {
    captureThumbRef.current = fn;
  }, []);
  const colorTriggerRef = useRef<HTMLButtonElement>(null);
  const colorPopoverRef = useRef<HTMLDivElement>(null);
  const [portalMounted, setPortalMounted] = useState(false);
  const [colorPopoverPos, setColorPopoverPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  useEffect(() => {
    setPortalMounted(true);
  }, []);

  const initialCached = getCachedCatalog();
  const initialProducts = (initialCached?.products as Product[] | undefined) ?? [];
  const initialDesigns = (initialCached?.designs as DesignAsset[] | undefined) ?? [];
  const initialProductMatch = initialProductSlug
    ? initialProducts.find(
        (p) => p.slug === initialProductSlug || p.id === initialProductSlug
      )
    : null;

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [designs, setDesigns] = useState<DesignAsset[]>(initialDesigns);
  const [business, setBusiness] = useState({
    currencyCode: initialCached?.businessSetting?.currencyCode ?? "INR",
    currencySymbol: initialCached?.businessSetting?.currencySymbol ?? "₹",
    dualSidePrintFeeMinor: initialCached?.businessSetting?.dualSidePrintFeeMinor ?? 25000,
  });
  const [prodSettings, setProdSettings] = useState<
    DtfRollSettingsSnapshot & {
      frontZoneWidthCm: number;
      frontZoneHeightCm: number;
      backZoneWidthCm: number;
      backZoneHeightCm: number;
    }
  >({
    dtfRollWidthCm: initialCached?.productionSetting?.dtfRollWidthCm ?? DEFAULT_DTF_SETTINGS.dtfRollWidthCm,
    rollSafeMarginCm: initialCached?.productionSetting?.rollSafeMarginCm ?? DEFAULT_DTF_SETTINGS.rollSafeMarginCm,
    maxSinglePrintHeightCm: initialCached?.productionSetting?.maxSinglePrintHeightCm ?? DEFAULT_DTF_SETTINGS.maxSinglePrintHeightCm,
    targetPrintDpi: initialCached?.productionSetting?.targetPrintDpi ?? DEFAULT_DTF_SETTINGS.targetPrintDpi,
    minAcceptableDpi: initialCached?.productionSetting?.minAcceptableDpi ?? DEFAULT_DTF_SETTINGS.minAcceptableDpi,
    recommendedDpi: initialCached?.productionSetting?.recommendedDpi ?? DEFAULT_DTF_SETTINGS.recommendedDpi,
    mirrorOutputForFilm: initialCached?.productionSetting?.mirrorOutputForFilm ?? DEFAULT_DTF_SETTINGS.mirrorOutputForFilm,
    frontZoneWidthCm: initialCached?.productionSetting?.frontZoneWidthCm ?? 28,
    frontZoneHeightCm: initialCached?.productionSetting?.frontZoneHeightCm ?? 36,
    backZoneWidthCm: initialCached?.productionSetting?.backZoneWidthCm ?? 30,
    backZoneHeightCm: initialCached?.productionSetting?.backZoneHeightCm ?? 40,
  });
  const [catalogLoading, setCatalogLoading] = useState(!initialCached);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Garment controls (STRICT: black | white only)
  const [selectedProductId, setSelectedProductId] = useState(
    (initialProductMatch ?? initialProducts[0])?.id ?? ""
  );
  const [colorCode, setColorCode] = useState<"black" | "white">(
    initialColorCode === "white" ? "white" : "black"
  );
  const [fitCode, setFitCode] = useState<"regular" | "oversized">(
    initialFitCode === "oversized" ? "oversized" : "regular"
  );
  const [sizeCode, setSizeCode] = useState(initialSizeCode || "M");
  const [quantity, setQuantity] = useState(1);

  // Studio step, view & mode (Step 1: design stickers first; Step 2: pick colour & size to add to cart)
  const [editorStep, setEditorStep] = useState<"setup" | "studio">("studio");
  const [studioView, setStudioView] = useState<StudioView>("front");
  const activeSide: "front" | "back" = studioView;
  const [visualMode, setVisualMode] = useState<GarmentVisualMode>("realistic");
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Multi-layer state + Undo/Redo stacks
  const [layers, setLayers] = useState<StudioLayerItem[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [rightsDeclared, setRightsDeclared] = useState(false);
  const [pastLayers, setPastLayers] = useState<StudioLayerItem[][]>([]);
  const [futureLayers, setFutureLayers] = useState<StudioLayerItem[][]>([]);

  const commitLayers = useCallback(
    (updater: (prev: StudioLayerItem[]) => StudioLayerItem[]) => {
      setLayers((prev) => {
        const next = updater(prev);
        setPastLayers((p) => [...p.slice(-24), prev]);
        setFutureLayers([]);
        return next;
      });
    },
    []
  );

  function handleUndo() {
    if (pastLayers.length === 0) return;
    const prevSnap = pastLayers[pastLayers.length - 1];
    setPastLayers((p) => p.slice(0, -1));
    setFutureLayers((f) => [layers, ...f]);
    setLayers(prevSnap);
  }

  function handleRedo() {
    if (futureLayers.length === 0) return;
    const nextSnap = futureLayers[0];
    setFutureLayers((f) => f.slice(1));
    setPastLayers((p) => [...p.slice(-24), layers]);
    setLayers(nextSnap);
  }

  // Tooling state
  const [activeTab, setActiveTab] = useState<
    "collection" | "stickers" | "text" | "layers"
  >("stickers");
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [collectionCat, setCollectionCat] = useState("All");
  const [designFilter, setDesignFilter] = useState("");
  const [newTextCopy, setNewTextCopy] = useState("");
  const [selectedFont, setSelectedFont] = useState<string>(DEFAULT_FONT);
  const [previewFont, setPreviewFont] = useState<string | null>(null);
  const [newTextThickness, setNewTextThickness] = useState<number>(2);
  const [previewThickness, setPreviewThickness] = useState<number | null>(null);
  const [newTextColor, setNewTextColor] = useState("#C8FF00");
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<string | null>(null);
  const undoToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [canvasDropActive, setCanvasDropActive] = useState(false);

  // Studio alignment, grouping, backend closet & cart editing state
  const [snapCenter, setSnapCenter] = useState(true);
  const [alignmentHint, setAlignmentHint] = useState<string | null>(null);
  const [checkedLayerIds, setCheckedLayerIds] = useState<string[]>([]);

  const [savedDesignId, setSavedDesignId] = useState<string | null>(null);
  const [designTitle, setDesignTitle] = useState("My VYBEX Custom Tee");
  const [designCategory, setDesignCategory] = useState<"DRAFT" | "COMPLETED">("DRAFT");
  const [isFavorite, setIsFavorite] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [customerSession, setCustomerSession] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);
  const [editingCartItemId, setEditingCartItemId] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const designQueryAppliedRef = useRef(false);

  // Load signed-in customer session if any
  useEffect(() => {
    let active = true;
    fetch("/api/customer/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (active && j?.ok && j.data?.customer) {
          setCustomerSession(j.data.customer);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Hydrate from ?savedId= or ?editCartItemId= or ?resume=1
  useEffect(() => {
    const savedIdParam = searchParams?.get("savedId");
    const editCartParam = searchParams?.get("editCartItemId");
    const resumeParam = searchParams?.get("resume");

    if (savedIdParam) {
      fetch(`/api/designs/saved/${encodeURIComponent(savedIdParam)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          if (!j?.ok || !j.data?.item) return;
          const item = j.data.item;
          setSavedDesignId(item.id);
          setDesignTitle(item.name || "My VYBEX Custom Tee");
          setDesignCategory(item.category === "COMPLETED" ? "COMPLETED" : "DRAFT");
          setIsFavorite(Boolean(item.isFavorite));
          setShareToken(item.shareToken ?? null);
          if (item.productId) setSelectedProductId(item.productId);
          setColorCode(normalizeTeeColorCode(item.colorCode));
          setFitCode(String(item.fitCode).toLowerCase().includes("over") ? "oversized" : "regular");
          setSizeCode(item.sizeCode || "M");
          if (item.customConfig) {
            setRightsDeclared(Boolean(item.customConfig.rightsDeclared));
            const restored = extractLayersFromConfig(item.customConfig);
            setLayers(restored);
            if (restored[0]) setSelectedLayerId(restored[0].id);
            const restoredText = restored.find((l) => l.kind === "text" && l.fontFamily);
            if (restoredText?.fontFamily) {
              setSelectedFont(restoredText.fontFamily);
              loadGoogleFont(restoredText.fontFamily);
              if (typeof restoredText.thickness === "number") {
                setNewTextThickness(restoredText.thickness);
              }
            }
          }
          setSaveStatus("saved");
          hydratedRef.current = true;
        })
        .catch(() => {});
      return;
    }

    if (editCartParam) {
      const localTarget = cart.items.find((it) => it.id === editCartParam);
      if (localTarget) {
        setEditingCartItemId(localTarget.id);
        setDesignTitle(`${localTarget.productName || "Bag Item"} (Edited)`);
        if (localTarget.productId) setSelectedProductId(localTarget.productId);
        setColorCode(normalizeTeeColorCode(localTarget.colorCode));
        const fc = String(localTarget.fitCode || "").toLowerCase();
        setFitCode(fc.includes("over") ? "oversized" : "regular");
        if (localTarget.sizeCode) setSizeCode(localTarget.sizeCode);
        if (localTarget.quantity) setQuantity(localTarget.quantity);
        if (localTarget.customConfig) {
          setRightsDeclared(Boolean(localTarget.customConfig.rightsDeclared));
          const restored = extractLayersFromConfig(localTarget.customConfig);
          setLayers(restored);
          if (restored[0]) setSelectedLayerId(restored[0].id);
          const restoredText = restored.find((l) => l.kind === "text" && l.fontFamily);
          if (restoredText?.fontFamily) {
            setSelectedFont(restoredText.fontFamily);
            loadGoogleFont(restoredText.fontFamily);
            if (typeof restoredText.thickness === "number") {
              setNewTextThickness(restoredText.thickness);
            }
          }
        }
        hydratedRef.current = true;
        return;
      }

      fetch("/api/cart", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          const items = j?.data?.items;
          if (!Array.isArray(items)) return;
          const target = items.find((it: { id: string }) => it.id === editCartParam);
          if (!target) return;
          setEditingCartItemId(target.id);
          setDesignTitle(`${target.productName || target.product?.name || "Bag Item"} (Edited)`);
          if (target.productId) setSelectedProductId(target.productId);
          setColorCode(normalizeTeeColorCode(target.colorCode ?? target.variant?.color?.code));
          const fc = String(target.fitCode ?? target.variant?.fit?.code ?? "").toLowerCase();
          setFitCode(fc.includes("over") ? "oversized" : "regular");
          const sc = target.sizeCode ?? target.variant?.size?.code;
          if (sc) setSizeCode(sc);
          if (target.quantity) setQuantity(target.quantity);
          if (target.customConfig) {
            setRightsDeclared(Boolean(target.customConfig.rightsDeclared));
            const restored = extractLayersFromConfig(target.customConfig);
            setLayers(restored);
            if (restored[0]) setSelectedLayerId(restored[0].id);
            const restoredText = restored.find((l) => l.kind === "text" && l.fontFamily);
            if (restoredText?.fontFamily) {
              setSelectedFont(restoredText.fontFamily);
              loadGoogleFont(restoredText.fontFamily);
              if (typeof restoredText.thickness === "number") {
                setNewTextThickness(restoredText.thickness);
              }
            }
          }
          hydratedRef.current = true;
        })
        .catch(() => {});
      return;
    }

    if (resumeParam === "1") {
      try {
        const raw =
          window.sessionStorage.getItem(STUDIO_DRAFT_KEY) ||
          window.localStorage.getItem("vybex_saved_design_latest");
        if (raw) {
          const draft = JSON.parse(raw) as StudioReviewDraft;
          setSelectedProductId(draft.productId);
          setColorCode(normalizeTeeColorCode(draft.colorCode));
          setFitCode(draft.fitCode === "oversized" ? "oversized" : "regular");
          setSizeCode(draft.sizeCode);
          setQuantity(draft.quantity);
          setRightsDeclared(Boolean(draft.customConfig.rightsDeclared));
          const restored = extractLayersFromConfig(draft.customConfig);
          setLayers(restored);
          if (restored[0]) setSelectedLayerId(restored[0].id);
          const restoredText = restored.find((l) => l.kind === "text" && l.fontFamily);
          if (restoredText?.fontFamily) {
            setSelectedFont(restoredText.fontFamily);
            loadGoogleFont(restoredText.fontFamily);
            if (typeof restoredText.thickness === "number") {
              setNewTextThickness(restoredText.thickness);
            }
          }
          hydratedRef.current = true;
        }
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const updateColorPopoverPos = useCallback(() => {
    if (!colorTriggerRef.current || typeof window === "undefined") return;
    const rect = colorTriggerRef.current.getBoundingClientRect();
    const pad = 10;
    const popW = Math.min(256, window.innerWidth - pad * 2);
    const measuredH = colorPopoverRef.current?.offsetHeight || 256;
    const popH = Math.min(measuredH, window.innerHeight - pad * 2);
    let left = rect.right - popW;
    if (left < pad) left = Math.max(pad, Math.min(window.innerWidth - popW - pad, rect.left));
    if (left + popW > window.innerWidth - pad) left = window.innerWidth - popW - pad;
    let top = rect.bottom + 8;
    if (top + popH > window.innerHeight - pad && rect.top > popH + 16) {
      top = rect.top - popH - 8;
    }
    top = Math.max(pad, Math.min(window.innerHeight - popH - pad, top));
    setColorPopoverPos({ top, left });
  }, []);

  // Exit fullscreen studio on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFullscreen]);

  // Close text color popover on Escape, outside click, and reposition on resize/scroll
  useEffect(() => {
    if (!colorPopoverOpen) return;
    updateColorPopoverPos();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !colorTriggerRef.current?.contains(target) &&
        !colorPopoverRef.current?.contains(target)
      ) {
        setColorPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setColorPopoverOpen(false);
        colorTriggerRef.current?.focus();
      }
    };
    const onReposition = () => updateColorPopoverPos();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [colorPopoverOpen, updateColorPopoverPos]);

  // Sync ?color= when navigating from Preset Designs
  useEffect(() => {
    const colorParam = searchParams?.get("color");
    if (colorParam === "white" || colorParam === "black") {
      setColorCode(colorParam);
    }
  }, [searchParams]);

  // Load catalog & designs via shared instant cache (fixes duplicate fetch on mount)
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const d = await fetchCatalogCached();
        if (!active) return;
        const loadedProducts: Product[] = (d.products as Product[] | undefined) ?? [];
        const loadedDesigns: DesignAsset[] = (d.designs as DesignAsset[] | undefined) ?? [];
        setProducts(loadedProducts);
        setDesigns(loadedDesigns);
        if (d.businessSetting) {
          setBusiness({
            currencyCode: d.businessSetting.currencyCode ?? "INR",
            currencySymbol: d.businessSetting.currencySymbol ?? "₹",
            dualSidePrintFeeMinor: d.businessSetting.dualSidePrintFeeMinor ?? 25000,
          });
        }
        if (d.productionSetting) {
          setProdSettings({
            dtfRollWidthCm: d.productionSetting.dtfRollWidthCm ?? 58,
            rollSafeMarginCm: d.productionSetting.rollSafeMarginCm ?? 1.5,
            maxSinglePrintHeightCm: d.productionSetting.maxSinglePrintHeightCm ?? 45,
            targetPrintDpi: d.productionSetting.targetPrintDpi ?? 300,
            minAcceptableDpi: d.productionSetting.minAcceptableDpi ?? 150,
            recommendedDpi: d.productionSetting.recommendedDpi ?? 300,
            mirrorOutputForFilm: d.productionSetting.mirrorOutputForFilm ?? true,
            frontZoneWidthCm: d.productionSetting.frontZoneWidthCm ?? 28,
            frontZoneHeightCm: d.productionSetting.frontZoneHeightCm ?? 36,
            backZoneWidthCm: d.productionSetting.backZoneWidthCm ?? 30,
            backZoneHeightCm: d.productionSetting.backZoneHeightCm ?? 40,
          });
        }
        if (loadedProducts.length > 0) {
          const match = initialProductSlug
            ? loadedProducts.find(
                (p) => p.slug === initialProductSlug || p.id === initialProductSlug
              )
            : null;
          setSelectedProductId((prev) => prev || (match ?? loadedProducts[0]).id);
        }
        const designSlugParam = searchParams?.get("design");
        if (
          designSlugParam &&
          !designQueryAppliedRef.current &&
          !searchParams?.get("savedId") &&
          !searchParams?.get("editCartItemId") &&
          !searchParams?.get("resume")
        ) {
          const catalog50 = buildPresetCatalog50(loadedDesigns);
          const matchedDesign =
            loadedDesigns.find(
              (item) => item.slug === designSlugParam || item.id === designSlugParam
            ) ??
            catalog50.find(
              (item) => item.slug === designSlugParam || item.id === designSlugParam
            );
          if (matchedDesign) {
            designQueryAppliedRef.current = true;
            const w = Math.min(28, matchedDesign.defaultWidthCm || 18);
            const h = Math.min(36, matchedDesign.defaultHeightCm || 18);
            const id = uid("design");
            setDesignTitle(matchedDesign.title);
            if ("teeColor" in matchedDesign && (matchedDesign.teeColor === "white" || matchedDesign.teeColor === "black")) {
              const urlColor = searchParams?.get("color");
              if (urlColor !== "white" && urlColor !== "black") {
                setColorCode(matchedDesign.teeColor);
              }
            }
            setLayers((prev) => {
              if (prev.length > 0) return prev;
              const seeded: StudioLayerItem[] = [
                {
                  id,
                  name: matchedDesign.title,
                  kind: "design",
                  surface: "front",
                  xPercent: 0.5,
                  yPercent: 0.44,
                  widthCm: w,
                  heightCm: h,
                  defaultWidthCm: w,
                  defaultHeightCm: h,
                  rotationDeg: 0,
                  visible: true,
                  locked: false,
                  src: matchedDesign.filePath,
                  designSlug: matchedDesign.slug,
                  hasAlpha: true,
                },
              ];
              if ("backFilePath" in matchedDesign && matchedDesign.backFilePath) {
                const bw = Math.min(26, matchedDesign.defaultWidthCm || 22);
                const bh = Math.min(34, Math.round(bw * 1.22 * 10) / 10);
                seeded.push({
                  id: uid("design-back"),
                  name: `${matchedDesign.title} (Back)`,
                  kind: "design",
                  surface: "back",
                  xPercent: 0.5,
                  yPercent: 0.36,
                  widthCm: bw,
                  heightCm: bh,
                  defaultWidthCm: bw,
                  defaultHeightCm: bh,
                  rotationDeg: 0,
                  visible: true,
                  locked: false,
                  src: matchedDesign.backFilePath,
                  designSlug: `${matchedDesign.slug}-back`,
                  hasAlpha: true,
                });
              }
              return seeded;
            });
            setSelectedLayerId((prev) => prev || id);
          }
        }
      } catch (err) {
        if (active) {
          setCatalogError(err instanceof Error ? err.message : "Could not load studio.");
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [initialProductSlug, searchParams]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const selectedVariant = useMemo(() => {
    if (!selectedProduct) return null;
    const isWantBlack = colorCode === "black";
    return (
      selectedProduct.variants.find(
        (v) =>
          (v.color.code.toLowerCase() === colorCode || v.color.isDark === isWantBlack) &&
          (v.fit.code.toLowerCase() === fitCode ||
            v.fit.name.toLowerCase().includes(fitCode)) &&
          v.size.code.toUpperCase() === sizeCode.toUpperCase()
      ) ?? selectedProduct.variants[0] ?? null
    );
  }, [selectedProduct, colorCode, fitCode, sizeCode]);

  const isDarkGarment = colorCode === "black";

  // Build synchronized TShirtCustomConfig from layers
  const customConfig = useMemo<TShirtCustomConfig>(() => {
    const base = createDefaultCustomConfig();
    base.rightsDeclared = rightsDeclared;
    base.rightsDeclaredAt = rightsDeclared ? new Date().toISOString() : null;
    base.customerPrintNotes = "";
    return buildConfigFromLayers(base, layers);
  }, [layers, rightsDeclared]);

  const unitPriceMinor = useMemo(() => {
    if (!selectedProduct || !selectedVariant) return 0;
    return calculateUnitPriceMinor({
      basePriceMinor: selectedProduct.basePriceMinor,
      variantOverrideMinor: selectedVariant.priceOverrideMinor,
      fitDeltaMinor: selectedVariant.fit.priceDeltaMinor,
      sizeDeltaMinor: selectedVariant.size.priceDeltaMinor,
      dualSidePrintFeeMinor: business.dualSidePrintFeeMinor,
      customConfig,
    });
  }, [selectedProduct, selectedVariant, business.dualSidePrintFeeMinor, customConfig]);

  const activeZoneW =
    activeSide === "front"
      ? prodSettings.frontZoneWidthCm
      : prodSettings.backZoneWidthCm;
  const activeZoneH =
    activeSide === "front"
      ? prodSettings.frontZoneHeightCm
      : prodSettings.backZoneHeightCm;

  const surfaceQualityReport = useMemo(() => {
    const sc = activeSide === "front" ? customConfig.front : customConfig.back;
    return evaluateSideQuality({
      side: activeSide,
      config: sc,
      garmentIsDark: isDarkGarment,
      settings: prodSettings,
    });
  }, [activeSide, customConfig, isDarkGarment, prodSettings]);

  const boundaryWarning = useMemo(() => {
    const activeSurfaceLayers = layers.filter(
      (l) => l.surface === activeSide && l.visible
    );
    for (const l of activeSurfaceLayers) {
      if (l.xPercent < 0.14 || l.xPercent > 0.86 || l.yPercent < 0.14 || l.yPercent > 0.86) {
        return `"${l.name}" is close to a seam boundary. Shift slightly inward.`;
      }
      if (l.widthCm > activeZoneW || l.heightCm > activeZoneH) {
        return `"${l.name}" exceeds ${activeSide} print boundary (${activeZoneW}×${activeZoneH} cm).`;
      }
    }
    return null;
  }, [layers, activeSide, activeZoneW, activeZoneH]);

  const hasAnyUpload = layers.some((l) => Boolean(l.uploadId));
  const selectedLayer = useMemo(
    () => (selectedLayerId ? layers.find((l) => l.id === selectedLayerId) ?? null : null),
    [layers, selectedLayerId]
  );

  const activeTextColor =
    selectedLayer?.kind === "text" && selectedLayer.colorHex
      ? selectedLayer.colorHex
      : newTextColor;
  const activeTextSwatch = useMemo(
    () =>
      TEXT_COLOR_SWATCHES.find(
        (sw) => sw.hex.toLowerCase() === activeTextColor.toLowerCase()
      ) ?? null,
    [activeTextColor]
  );

  // Derived layers for 3D preview only — hovering a font/thickness NEVER mutates saved layers
  const displayLayers = useMemo(() => {
    if (!previewFont && previewThickness === null) return layers;
    const targetTextId =
      selectedLayer?.kind === "text"
        ? selectedLayer.id
        : layers.find((l) => l.kind === "text" && l.surface === activeSide)?.id ??
          layers.find((l) => l.kind === "text")?.id ??
          null;
    if (!targetTextId) return layers;
    return layers.map((l) => {
      if (l.id !== targetTextId) return l;
      const nextFont = previewFont ?? l.fontFamily ?? selectedFont;
      const nextStep = previewThickness ?? l.thickness ?? newTextThickness;
      const resolved = resolveFontThickness(nextFont, nextStep);
      return {
        ...l,
        fontFamily: nextFont,
        thickness: resolved.step,
        fontWeight: resolved.fontWeight,
      };
    });
  }, [layers, previewFont, previewThickness, selectedLayer, activeSide, selectedFont, newTextThickness]);

  // Add or Replace helper (Replace preserves position & dimensions!)
  const addOrReplaceGraphic = useCallback(
    (
      item: Omit<StudioLayerItem, "id" | "xPercent" | "yPercent" | "rotationDeg" | "visible" | "locked">,
      dropX?: number,
      dropY?: number
    ) => {
      if (replaceTargetId) {
        commitLayers((prev) =>
          prev.map((l) =>
            l.id === replaceTargetId
              ? {
                  ...l,
                  name: item.name,
                  kind: item.kind,
                  src: item.src,
                  designSlug: item.designSlug,
                  uploadId: item.uploadId,
                  uploadFilename: item.uploadFilename,
                  nativeWidthPx: item.nativeWidthPx,
                  nativeHeightPx: item.nativeHeightPx,
                  hasAlpha: item.hasAlpha,
                  avgLuminance: item.avgLuminance,
                }
              : l
          )
        );
        setReplaceTargetId(null);
        setActiveTab("layers");
        return;
      }

      const surf: "front" | "back" = item.surface === "back" ? "back" : "front";
      const defaults = getDefaultPlacement(
        surf,
        item.kind === "sticker" ? "sticker" : "design"
      );
      const zW = surf === "back" ? prodSettings.backZoneWidthCm : prodSettings.frontZoneWidthCm;
      const zH = surf === "back" ? prodSettings.backZoneHeightCm : prodSettings.frontZoneHeightCm;
      const clamped = clampLayerCenter(
        dropX ?? defaults.xPercent,
        dropY ?? defaults.yPercent,
        item.widthCm,
        item.heightCm,
        zW,
        zH
      );

      const id = uid(item.kind);
      commitLayers((prev) => [
        ...prev,
        {
          ...item,
          surface: surf,
          id,
          xPercent: clamped.xPercent,
          yPercent: clamped.yPercent,
          rotationDeg: 0,
          visible: true,
          locked: false,
        },
      ]);
      setSelectedLayerId(id);
    },
    [commitLayers, prodSettings.backZoneHeightCm, prodSettings.backZoneWidthCm, prodSettings.frontZoneHeightCm, prodSettings.frontZoneWidthCm, replaceTargetId]
  );

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/uploads/artwork", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || `Upload failed (${res.status})`);
      }
      const u = json.data;
      const aspect = u.pixelWidth > 0 && u.pixelHeight > 0 ? u.pixelHeight / u.pixelWidth : 1;
      const w = Math.min(18, activeZoneW);
      const h = Math.min(activeZoneH, Math.max(4, Number((w * aspect).toFixed(1))));
      addOrReplaceGraphic({
        name: u.filename || "Uploaded Artwork",
        kind: "artwork",
        surface: activeSide,
        widthCm: w,
        heightCm: h,
        defaultWidthCm: w,
        defaultHeightCm: h,
        src: u.previewUrl,
        uploadId: u.uploadId,
        uploadFilename: u.filename,
        nativeWidthPx: u.pixelWidth,
        nativeHeightPx: u.pixelHeight,
        hasAlpha: Boolean(u.hasAlpha),
        avgLuminance: typeof u.avgLuminance === "number" ? u.avgLuminance : null,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleSelectDesign(d: DesignAsset, dx?: number, dy?: number) {
    const w = Math.min(activeZoneW, d.defaultWidthCm || 18);
    const h = Math.min(activeZoneH, d.defaultHeightCm || 18);
    addOrReplaceGraphic(
      {
        name: d.title,
        kind: "design",
        surface: activeSide,
        widthCm: w,
        heightCm: h,
        defaultWidthCm: w,
        defaultHeightCm: h,
        src: d.filePath,
        designSlug: d.slug,
        hasAlpha: true,
      },
      dx,
      dy
    );
  }

  function handleAddSticker(st: (typeof STUDIO_STICKERS)[number], dx?: number, dy?: number) {
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(st.svg)}`;
    const sz = Math.round(activeZoneW * 0.22 * 10) / 10;
    addOrReplaceGraphic(
      {
        name: st.title,
        kind: "sticker",
        surface: activeSide,
        widthCm: sz,
        heightCm: sz,
        defaultWidthCm: sz,
        defaultHeightCm: sz,
        src,
        designSlug: st.id,
        hasAlpha: true,
      },
      dx,
      dy
    );
  }

  const handleUpdateLayer = useCallback(
    (layerId: string, patch: Partial<StudioLayerItem>, commit = false) => {
      const updater = (prev: StudioLayerItem[]) =>
        prev.map((l) => (l.id === layerId && !l.locked ? { ...l, ...patch } : l));
      if (commit) {
        commitLayers(updater);
      } else {
        setLayers(updater);
      }
    },
    [commitLayers]
  );

  const handleSelectFont = useCallback(
    (font: string) => {
      const targetStep =
        selectedLayer && selectedLayer.kind === "text"
          ? selectedLayer.thickness ?? newTextThickness
          : newTextThickness;
      const resolved = resolveFontThickness(font, targetStep);
      loadGoogleFont(font, resolved.fontWeight);
      setPreviewFont(null);
      setSelectedFont(font);
      setNewTextThickness(resolved.step);
      if (selectedLayer && selectedLayer.kind === "text" && !selectedLayer.locked) {
        handleUpdateLayer(
          selectedLayer.id,
          { fontFamily: font, thickness: resolved.step, fontWeight: resolved.fontWeight },
          true
        );
      }
    },
    [handleUpdateLayer, selectedLayer, newTextThickness]
  );

  const handleChangeThickness = useCallback(
    (step: number) => {
      const activeFont =
        selectedLayer?.kind === "text" ? selectedLayer.fontFamily ?? selectedFont : selectedFont;
      const resolved = resolveFontThickness(activeFont, step);
      loadGoogleFont(activeFont, resolved.fontWeight);
      setPreviewThickness(null);
      setNewTextThickness(resolved.step);
      if (selectedLayer && selectedLayer.kind === "text" && !selectedLayer.locked) {
        handleUpdateLayer(
          selectedLayer.id,
          { thickness: resolved.step, fontWeight: resolved.fontWeight },
          true
        );
      }
    },
    [handleUpdateLayer, selectedLayer, selectedFont]
  );

  function handleAddTextLayer() {
    if (!newTextCopy.trim()) return;
    const id = uid("txt");
    const resolved = resolveFontThickness(selectedFont, newTextThickness);
    loadGoogleFont(selectedFont, resolved.fontWeight);
    const textPos = getDefaultPlacement(activeSide, "text");
    const clamped = clampLayerCenter(
      textPos.xPercent,
      textPos.yPercent,
      18,
      4.5,
      activeZoneW,
      activeZoneH
    );
    commitLayers((prev) => [
      ...prev,
      {
        id,
        name: `Text: ${newTextCopy.trim().slice(0, 14)}`,
        kind: "text",
        surface: activeSide,
        xPercent: clamped.xPercent,
        yPercent: clamped.yPercent,
        widthCm: 18,
        heightCm: 4.5,
        defaultWidthCm: 18,
        defaultHeightCm: 4.5,
        rotationDeg: 0,
        visible: true,
        locked: false,
        text: newTextCopy.trim(),
        fontFamily: selectedFont,
        fontWeight: resolved.fontWeight,
        thickness: resolved.step,
        colorHex: newTextColor,
        fontSizeCm: 3.2,
      },
    ]);
    setNewTextCopy("");
    setSelectedLayerId(id);
  }

  function applySnap(val: number, axis: "X" | "Y"): number {
    if (!snapCenter) return val;
    if (Math.abs(val - 0.5) <= 0.025) {
      const msg = `Snapped ${axis} Center (50%)`;
      setAlignmentHint((prev) => (prev === msg ? prev : msg));
      return 0.5;
    }
    setAlignmentHint((prev) => (prev === null ? prev : null));
    return val;
  }

  function groupCheckedLayers() {
    if (checkedLayerIds.length < 2) return;
    const grp = uid("grp");
    commitLayers((prev) =>
      prev.map((l) => (checkedLayerIds.includes(l.id) ? { ...l, groupId: grp } : l))
    );
    setCheckedLayerIds([]);
    setSavedNotice("Selected layers grouped together.");
    setTimeout(() => setSavedNotice(null), 2500);
  }

  function ungroupByGroupId(grpId: string) {
    commitLayers((prev) =>
      prev.map((l) => (l.groupId === grpId ? { ...l, groupId: null } : l))
    );
  }

  function moveLayerOrder(id: string, dir: "up" | "down") {
    commitLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const targetIdx = dir === "up" ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  }

  function duplicateLayer(id: string) {
    const src = layers.find((l) => l.id === id);
    if (!src) return;
    const newId = uid("dup");
    const zW = src.surface === "back" ? prodSettings.backZoneWidthCm : prodSettings.frontZoneWidthCm;
    const zH = src.surface === "back" ? prodSettings.backZoneHeightCm : prodSettings.frontZoneHeightCm;
    const clamped = clampLayerCenter(
      src.xPercent + 0.06,
      src.yPercent + 0.06,
      src.widthCm,
      src.heightCm,
      zW,
      zH
    );
    commitLayers((prev) => [
      ...prev,
      {
        ...src,
        id: newId,
        groupId: null,
        name: `${src.name} (Copy)`,
        xPercent: clamped.xPercent,
        yPercent: clamped.yPercent,
        locked: false,
      },
    ]);
    setSelectedLayerId(newId);
  }

  function removeLayer(id: string, showUndoToast = false) {
    commitLayers((prev) => prev.filter((l) => l.id !== id));
    setCheckedLayerIds((prev) => prev.filter((cid) => cid !== id));
    if (selectedLayerId === id) setSelectedLayerId(null);
    if (showUndoToast) {
      setUndoToast("Sticker deleted");
      if (undoToastTimerRef.current) clearTimeout(undoToastTimerRef.current);
      undoToastTimerRef.current = setTimeout(() => setUndoToast(null), 5000);
    }
  }

  function buildDraft(): StudioReviewDraft | null {
    if (!selectedProduct || !selectedVariant) return null;
    return {
      productId: selectedProduct.id,
      productSlug: selectedProduct.slug,
      productName: selectedProduct.name,
      variantId: selectedVariant.id,
      sku: selectedVariant.sku,
      colorCode,
      colorName: colorCode === "black" ? "BLACK" : "WHITE",
      isDark: isDarkGarment,
      fitCode,
      fitName: fitCode === "oversized" ? "Oversized Fit" : "Regular Fit",
      sizeCode,
      quantity,
      unitPriceMinor,
      currencySymbol: business.currencySymbol,
      currencyCode: business.currencyCode,
      customConfig,
      frontPreviewDataUrl: null,
      backPreviewDataUrl: null,
    };
  }

  const persistSavedDesign = useCallback(
    async (opts?: {
      category?: "DRAFT" | "COMPLETED";
      createVersionLabel?: string;
      quiet?: boolean;
    }): Promise<{ id: string; shareToken: string } | null> => {
      if (!selectedProduct) return null;
      setSaveStatus("saving");
      try {
        const previewThumb = captureThumbRef.current?.() ?? null;
        const previewFrontUrl = studioView === "front" ? previewThumb : undefined;
        const previewBackUrl = studioView === "back" ? previewThumb : undefined;
        const res = await fetch("/api/designs/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            savedId: savedDesignId ?? undefined,
            name: designTitle.trim() || "My VYBEX Custom Tee",
            category: opts?.category ?? designCategory,
            isFavorite,
            productId: selectedProduct.id,
            productSlug: selectedProduct.slug,
            colorCode,
            fitCode,
            sizeCode,
            customConfig,
            ...(previewFrontUrl !== undefined ? { previewFrontUrl } : {}),
            ...(previewBackUrl !== undefined ? { previewBackUrl } : {}),
            createVersionLabel: opts?.createVersionLabel,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok || !json.data?.item) {
          setSaveStatus("error");
          return null;
        }
        const saved = json.data.item;
        setSavedDesignId(saved.id);
        if (saved.shareToken) setShareToken(saved.shareToken);
        setSaveStatus("saved");
        if (!opts?.quiet) {
          setSavedNotice(
            opts?.createVersionLabel
              ? `Saved version "${opts.createVersionLabel}" to My Closet.`
              : customerSession
                ? "Design saved to your personal My Closet."
                : "Design saved to your session closet. Sign in inside My Closet to keep permanently."
          );
          setTimeout(() => setSavedNotice(null), 4000);
        }
        return { id: saved.id, shareToken: saved.shareToken };
      } catch {
        setSaveStatus("error");
        return null;
      }
    },
    [
      selectedProduct,
      savedDesignId,
      designTitle,
      designCategory,
      isFavorite,
      colorCode,
      fitCode,
      sizeCode,
      customConfig,
      customerSession,
      studioView,
    ]
  );

  // Automatic debounced autosave whenever user edits layers/title/variant
  useEffect(() => {
    if (!selectedProduct || (layers.length === 0 && !savedDesignId)) return;
    if (editingCartItemId) return;
    if (hydratedRef.current) {
      hydratedRef.current = false;
      return;
    }
    const draft = buildDraft();
    if (draft) {
      try {
        window.localStorage.setItem("vybex_saved_design_latest", JSON.stringify(draft));
        window.sessionStorage.setItem(STUDIO_DRAFT_KEY, JSON.stringify(draft));
      } catch {
        // ignore
      }
    }
    const timer = setTimeout(() => {
      void persistSavedDesign({ quiet: true });
    }, 1800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, colorCode, fitCode, sizeCode, designTitle, designCategory, isFavorite, rightsDeclared]);

  async function handleSaveDesign() {
    const draft = buildDraft();
    if (draft) {
      try {
        window.localStorage.setItem("vybex_saved_design_latest", JSON.stringify(draft));
        window.sessionStorage.setItem(STUDIO_DRAFT_KEY, JSON.stringify(draft));
      } catch {
        // ignore
      }
    }
    await persistSavedDesign({ category: designCategory });
  }

  async function handleSaveSnapshotVersion() {
    const label = `Snapshot v${pastLayers.length + 1} (${colorCode === "black" ? "Black" : "White"})`;
    await persistSavedDesign({ category: "COMPLETED", createVersionLabel: label });
    setDesignCategory("COMPLETED");
  }

  async function handleSharePreview() {
    const ensured =
      savedDesignId && shareToken
        ? { id: savedDesignId, shareToken }
        : await persistSavedDesign({ category: "COMPLETED", quiet: true });
    if (!ensured) return;
    try {
      await fetch(`/api/designs/saved/${encodeURIComponent(ensured.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareEnabled: true }),
      });
      const shareUrl = `${window.location.origin}/share/${ensured.shareToken}`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setSavedNotice(`Share link copied: /share/${ensured.shareToken}`);
      } else {
        setSavedNotice(`Share ready at /share/${ensured.shareToken}`);
      }
      setTimeout(() => setSavedNotice(null), 5000);
    } catch {
      setCartError("Could not enable share preview link.");
    }
  }

  function handleReviewDesign() {
    const draft = buildDraft();
    if (!draft) return;
    if (hasAnyUpload && !rightsDeclared) {
      setCartError("Confirm artwork rights before reviewing your design.");
      return;
    }
    try {
      window.sessionStorage.setItem(STUDIO_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
    router.push("/review-order");
  }

  async function handleUpdateCartItem() {
    const draft = buildDraft();
    if (!draft || !editingCartItemId) return;
    if (!colorCode || !sizeCode) {
      setCartError("Choose a shirt colour and size before updating your bag.");
      return;
    }
    if (hasAnyUpload && !rightsDeclared) {
      setCartError("Confirm artwork rights before updating your bag item.");
      return;
    }
    setCartError(null);
    setAddingToCart(true);
    try {
      const thumb = captureThumbRef.current?.() ?? null;
      const res = await updateItem({
        itemId: editingCartItemId,
        variantId: draft.variantId,
        sku: draft.sku,
        colorCode: draft.colorCode,
        colorName: draft.colorName,
        fitCode: draft.fitCode,
        fitName: draft.fitName,
        sizeCode: draft.sizeCode,
        quantity,
        unitPriceMinor: draft.unitPriceMinor,
        customConfig,
        frontPreviewDataUrl: studioView === "front" ? thumb : undefined,
        backPreviewDataUrl: studioView === "back" ? thumb : undefined,
        thumbnailDataUrl: thumb ?? undefined,
        rightsDeclared,
      });
      if (!res.ok) {
        setCartError(res.error || "Could not update bag item.");
        return;
      }
      setSavedNotice("Bag item updated cleanly.");
      router.push("/cart");
    } catch {
      setCartError("Could not update bag item.");
    } finally {
      setAddingToCart(false);
    }
  }

  async function handlePutInBag() {
    const draft = buildDraft();
    if (!draft) return;
    if (!colorCode || !sizeCode) {
      setCartError("Choose a shirt colour and size before adding to bag.");
      return;
    }
    if (!selectedVariant?.inStock) {
      setCartError("Selected size is out of stock.");
      return;
    }
    if (hasAnyUpload && !rightsDeclared) {
      setCartError("Confirm artwork rights before placing your design in the bag.");
      return;
    }

    setCartError(null);
    setAddingToCart(true);
    const thumb = captureThumbRef.current?.() ?? null;

    await triggerPutInBag(
      {
        productName: draft.productName,
        isDark: isDarkGarment,
        fitCode,
        customConfig,
        sourceEl: stageRef.current,
      },
      async () => {
        const res = await addToBag({
          productId: draft.productId,
          productSlug: draft.productSlug,
          productName: draft.productName,
          variantId: draft.variantId,
          sku: draft.sku,
          colorCode: draft.colorCode,
          colorName: draft.colorName,
          fitCode: draft.fitCode,
          fitName: draft.fitName,
          sizeCode: draft.sizeCode,
          quantity,
          unitPriceMinor: draft.unitPriceMinor,
          customConfig,
          thumbnailDataUrl: thumb,
          rightsDeclared,
        });
        if (!res.ok) {
          setCartError(res.error || "Could not add to bag.");
          return false;
        }
        setSavedNotice(`Added to bag (${res.itemCount} in bag).`);
        setTimeout(() => setSavedNotice(null), 3000);
        return true;
      }
    );
    setAddingToCart(false);
  }

  const targetAngle: GarmentAnglePreset = studioView === "back" ? "back" : "front";

  const frontZoneSize = useMemo(
    () => ({ widthCm: prodSettings.frontZoneWidthCm, heightCm: prodSettings.frontZoneHeightCm }),
    [prodSettings.frontZoneWidthCm, prodSettings.frontZoneHeightCm]
  );
  const backZoneSize = useMemo(
    () => ({ widthCm: prodSettings.backZoneWidthCm, heightCm: prodSettings.backZoneHeightCm }),
    [prodSettings.backZoneWidthCm, prodSettings.backZoneHeightCm]
  );
  const handleSelectLayerStable = useCallback((id: string | null) => {
    setSelectedLayerId(id);
  }, []);
  const handleDeleteLayerStable = useCallback(
    (id: string, meta?: { viaTrash?: boolean }) => {
      removeLayer(id, Boolean(meta?.viaTrash));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedLayerId]
  );
  const currentStepNumber: 1 | 2 | 3 | 4 =
    editorStep === "setup"
      ? 3
      : activeTab === "text" || activeTab === "layers"
        ? 2
        : 1;

  const filteredDesigns = useMemo(() => {
    const q = designFilter.trim().toLowerCase();
    return designs.filter((d) => {
      const matchCat =
        collectionCat === "All" ||
        d.category.toLowerCase().includes(collectionCat.toLowerCase().split(" ")[0]) ||
        d.tags.toLowerCase().includes(collectionCat.toLowerCase().split(" ")[0]);
      const matchQ =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.tags.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [designs, collectionCat, designFilter]);

  if (catalogLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center vx-bg-workbench font-mono text-xs uppercase text-vx-muted">
        Loading VYBEX 3D Design Studio…
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-10 2xl:px-16 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-vx-heading">Studio Unavailable</h1>
        <p className="text-sm text-vx-muted">{catalogError}</p>
        <Link href="/shop" className="inline-block px-6 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs uppercase">
          Return to Wardrobe
        </Link>
      </div>
    );
  }

  return (
    <div className="vx-bg-workbench min-h-screen">
      <h1 className="sr-only">VYBEX 3D T-Shirt Customizer Studio</h1>
      {/* Studio Top Bar */}
      <div className="border-b border-vx-divider bg-vx-surface-elevated/95 backdrop-blur-sm">
        <div className="w-full px-4 sm:px-6 lg:px-10 2xl:px-16 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted">
                VYBEX 3D Design Studio
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <input
                  type="text"
                  value={designTitle}
                  onChange={(e) => setDesignTitle(e.target.value)}
                  aria-label="Design Name"
                  className="font-display text-xl sm:text-2xl font-bold text-vx-heading bg-transparent border-b border-transparent hover:border-vx-divider focus:border-vx-input-border outline-none min-w-[200px]"
                />
                <button
                  type="button"
                  onClick={() => setIsFavorite((f) => !f)}
                  aria-label="Toggle Favourite"
                  className={`p-1.5 rounded-full border transition-colors ${
                    isFavorite
                      ? "bg-rose-50 border-rose-300 text-rose-600"
                      : "bg-vx-surface border-vx-divider text-vx-muted hover:text-vx-heading"
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFavorite ? "fill-rose-500" : ""}`} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
              <span
                className={`px-2.5 py-1 border ${
                  saveStatus === "saving"
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : saveStatus === "saved"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : saveStatus === "error"
                        ? "border-red-300 bg-red-50 text-red-800"
                        : "border-vx-divider bg-vx-surface text-vx-muted"
                }`}
              >
                {saveStatus === "saving"
                  ? "Saving…"
                  : saveStatus === "saved"
                    ? "Saved to Closet"
                    : saveStatus === "error"
                      ? "Save Failed"
                      : "Ready"}
              </span>
              <Link
                href="/my-closet"
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
              >
                <FolderOpen className="w-3 h-3" /> My Closet
              </Link>
            </div>
          </div>

          {/* 4-Step Studio Workflow Bar */}
          <div className="shrink-0 font-mono text-[10px] sm:text-[11px] overflow-x-auto">
            <div className="inline-flex items-center border border-vx-divider bg-vx-surface p-0.5">
              {(
                [
                  {
                    step: 1,
                    label: "1. Design",
                    onClick: () => {
                      setEditorStep("studio");
                      if (activeTab !== "stickers" && activeTab !== "collection") {
                        setActiveTab("stickers");
                      }
                    },
                  },
                  {
                    step: 2,
                    label: "2. Customize",
                    onClick: () => {
                      setEditorStep("studio");
                      setActiveTab("text");
                    },
                  },
                  {
                    step: 3,
                    label: "3. Fit & Size",
                    onClick: () => setEditorStep("setup"),
                  },
                  {
                    step: 4,
                    label: "4. Review",
                    onClick: () => handleReviewDesign(),
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={item.onClick}
                  className={`px-2.5 sm:px-3 py-1.5 uppercase whitespace-nowrap transition-colors ${
                    currentStepNumber === item.step
                      ? "bg-vx-accent text-vx-accent-ink font-bold"
                      : currentStepNumber > item.step
                        ? "text-vx-heading hover:bg-vx-surface-elevated"
                        : "text-vx-muted hover:text-vx-heading"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Contextual Toolbar row — swaps options below the fixed step buttons without moving them */}
        <div className="border-t border-vx-divider bg-vx-surface">
          <div className="w-full px-4 sm:px-6 lg:px-10 2xl:px-16 py-2 min-h-[44px] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            {editorStep === "studio" ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ["realistic", "Realistic Preview"],
                      ["print-area", "Print Areas"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setVisualMode(mode)}
                      className={`px-3 py-1 border uppercase transition-colors ${
                        visualMode === mode
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : "border-vx-divider bg-vx-surface-elevated text-vx-heading hover:border-vx-input-border"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSnapCenter((s) => !s)}
                    title="Toggle center snap"
                    className={`px-2.5 py-1 border uppercase inline-flex items-center gap-1 ${
                      snapCenter
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-vx-divider bg-vx-surface-elevated text-vx-heading"
                    }`}
                  >
                    <Magnet className="w-3.5 h-3.5" /> Snap
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompareModal(true)}
                    className="px-3 py-1 border border-vx-input-border bg-vx-surface-elevated text-vx-heading uppercase hover:bg-vx-surface"
                  >
                    Before / After
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between w-full text-[10px] uppercase tracking-wider text-vx-muted">
                <span>Step 2 · Choose shirt colour, fit, size &amp; quantity</span>
                <span className="text-vx-heading font-bold">
                  {layers.length} {layers.length === 1 ? "layer" : "layers"} ready
                </span>
              </div>
            )}
          </div>
        </div>

        {editingCartItemId && (
          <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-center font-mono text-[11px] text-amber-900">
            Editing item from your Shopping Bag: click &ldquo;Update Item in Bag&rdquo; when finished to keep your cart synced.
          </div>
        )}
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 2xl:px-16 py-4">
        {editorStep === "setup" ? (
          /* STEP 2: CHOOSE COLOUR, FIT, SIZE & ADD TO CART */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="bg-vx-surface-elevated border border-vx-divider p-3 flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      ["front", "Front"],
                      ["back", "Back"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setStudioView(v)}
                      className={`px-3.5 py-1.5 border font-mono text-[11px] uppercase ${
                        studioView === v
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : "border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted">
                  Step 2 · Preview &amp; Add to Cart
                </span>
              </div>

              <div
                ref={stageRef}
                className={`border p-4 sm:p-6 shadow-pearl transition-colors duration-200 ${
                  isDarkGarment
                    ? "border-[#E4E4C7] vx-stage-black text-[#1F1A14]"
                    : "border-[#1E3A6D] vx-stage-white text-[#F1F5F9]"
                }`}
              >
                <div className="relative h-[420px] sm:h-[520px] w-full">
                  <Continuous3DStudioStage
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    visualMode="realistic"
                    targetAngle={targetAngle}
                    allowOrbit={false}
                    zoomScale={1}
                    resetSignal={0}
                    layers={layers}
                    selectedLayerId={null}
                    allowedSurfaces={["front", "back"]}
                    onCaptureReady={handleCaptureReady}
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-vx-surface-elevated border border-vx-divider p-6 space-y-5 shadow-pearl">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-vx-accent-secondary">
                      Step 02 // Final Details
                    </div>
                    <h2 className="font-display text-2xl font-bold text-vx-heading mt-1">
                      Choose Colour &amp; Size
                    </h2>
                    <p className="text-xs text-vx-muted mt-1">
                      Your custom design is ready ({layers.length} {layers.length === 1 ? "sticker" : "stickers"}). Select your garment options to add to bag.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorStep("studio")}
                    className="px-3 py-1.5 border border-vx-divider bg-vx-surface text-vx-heading font-mono text-[10px] uppercase inline-flex items-center gap-1 hover:border-vx-input-border shrink-0"
                  >
                    <ArrowLeft className="w-3 h-3" /> Edit
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[11px] uppercase text-vx-muted">Shirt colour</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(["black", "white"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColorCode(c)}
                        className={`py-3 border font-mono text-xs uppercase flex items-center justify-center gap-2 ${
                          colorCode === c
                            ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                            : "border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full border ${
                            c === "black" ? "bg-[#0A0A0C] border-neutral-500" : "bg-white border-neutral-400"
                          }`}
                        />
                        {c === "black" ? "BLACK" : "WHITE"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[11px] uppercase text-vx-muted">Fit</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(["regular", "oversized"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFitCode(f)}
                        className={`py-3 border font-mono text-xs uppercase ${
                          fitCode === f
                            ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                            : "border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-accent"
                        }`}
                      >
                        {f === "regular" ? "Regular Fit" : "Oversized Fit"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[11px] uppercase text-vx-muted">
                    Size &amp; Quantity
                  </div>
                  <div className="grid grid-cols-6 gap-2 items-center">
                    {["S", "M", "L", "XL", "XXL"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSizeCode(s)}
                        className={`py-2.5 border font-mono text-xs font-bold ${
                          sizeCode === s
                            ? "border-vx-accent bg-vx-accent text-vx-accent-ink"
                            : "border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="border border-vx-input-border bg-vx-surface py-2.5 px-1 text-center font-mono text-xs text-vx-heading"
                      aria-label="Quantity"
                    />
                  </div>
                </div>

                {hasAnyUpload && (
                  <label className="flex items-start gap-2 p-2.5 border border-vx-input-border bg-vx-surface text-vx-text text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rightsDeclared}
                      onChange={(e) => setRightsDeclared(e.target.checked)}
                      className="mt-0.5 accent-vx-accent"
                    />
                    <span>
                      <strong>Commercial Rights:</strong> I own or hold print rights to my uploaded artwork.
                    </span>
                  </label>
                )}

                {cartError && <div className="p-2.5 bg-red-50 border border-red-300 text-red-900 text-xs">{cartError}</div>}
                {savedNotice && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-400 text-emerald-900 text-xs font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                    {savedNotice}
                  </div>
                )}

                {editingCartItemId ? (
                  <button
                    type="button"
                    disabled={addingToCart}
                    onClick={handleUpdateCartItem}
                    className="w-full py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {addingToCart ? "Updating Bag…" : "UPDATE ITEM IN BAG"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={addingToCart || isAnimating || !selectedVariant?.inStock}
                    onClick={handlePutInBag}
                    className="w-full py-4 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {addingToCart ? "Folding into Bag…" : "ADD TO CART"}
                  </button>
                )}

                <p className="text-[11px] font-mono text-vx-muted text-center">
                  Pricing is confirmed over WhatsApp before production.
                </p>

                <div className="pt-3 border-t border-vx-divider space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                    <span className="text-vx-muted">Closet Status:</span>
                    <div className="flex gap-1">
                      {(["DRAFT", "COMPLETED"] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setDesignCategory(cat)}
                          className={`px-2 py-0.5 border ${
                            designCategory === cat
                              ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                              : "border-vx-divider bg-vx-surface text-vx-muted"
                          }`}
                        >
                          {cat === "DRAFT" ? "Draft" : "Completed"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSaveDesign}
                      className="py-2 border border-vx-divider bg-vx-surface text-vx-heading font-mono text-[10px] uppercase tracking-wider hover:border-vx-input-border"
                    >
                      Save to Closet
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSnapshotVersion}
                      className="py-2 border border-vx-divider bg-vx-surface text-vx-heading font-mono text-[10px] uppercase tracking-wider hover:border-vx-input-border inline-flex items-center justify-center gap-1"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" /> Save Version
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSharePreview}
                      className="py-2 border border-vx-divider bg-vx-surface-elevated text-vx-heading font-mono text-[10px] uppercase tracking-wider hover:border-vx-input-border inline-flex items-center justify-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share Link
                    </button>
                    <button
                      type="button"
                      onClick={handleReviewDesign}
                      className="py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading font-mono text-[10px] uppercase tracking-wider hover:bg-vx-surface"
                    >
                      Review Design
                    </button>
                  </div>
                  {!customerSession && (
                    <p className="text-[11px] text-vx-muted text-center pt-1">
                      Guest session active:{" "}
                      <Link href="/my-closet" className="underline text-vx-heading font-semibold">
                        sign in inside My Closet
                      </Link>{" "}
                      to keep saved designs across devices.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* SCREEN 2: DEDICATED FRONT & BACK STICKER EDITING WORKSPACE */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: LARGE FULL-HEIGHT 3D GARMENT PREVIEW (7 cols) */}
            <div
              className={
                isFullscreen
                  ? "fixed inset-0 z-50 bg-vx-bg p-4 sm:p-6 flex flex-col gap-3 overflow-auto"
                  : "lg:col-span-7 space-y-3 lg:sticky lg:top-20"
              }
            >
              <div className="bg-vx-surface-elevated border border-vx-divider p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["front", "Front"],
                      ["back", "Back"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setStudioView(v)}
                      className={`px-3.5 py-1.5 border font-mono text-[11px] uppercase ${
                        studioView === v
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                          : "border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center border border-vx-divider bg-vx-surface p-0.5 mr-1">
                    {(["black", "white"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColorCode(c)}
                        title={c === "black" ? "Black tee (Ivory stage)" : "White tee (Navy stage)"}
                        className={`px-2 py-1 font-mono text-[10px] uppercase inline-flex items-center gap-1 transition-colors ${
                          colorCode === c
                            ? "bg-vx-accent text-vx-accent-ink font-bold"
                            : "text-vx-heading hover:bg-vx-surface-elevated"
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full border ${
                            c === "black"
                              ? "bg-[#111827] border-neutral-500"
                              : "bg-white border-neutral-400"
                          }`}
                        />
                        {c === "black" ? "Blk" : "Wht"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudioView((v) => (v === "front" ? "back" : "front"))}
                    title="Flip garment 180° between Front and Back"
                    className="p-1.5 px-2 border border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border inline-flex items-center gap-1 font-mono text-[10px] uppercase"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 180°
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen((f) => !f)}
                    title={isFullscreen ? "Exit fullscreen studio" : "Expand fullscreen studio"}
                    className="p-1.5 border border-vx-divider bg-vx-surface text-vx-heading hover:border-vx-input-border"
                  >
                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={pastLayers.length === 0}
                    title="Undo"
                    className="p-1.5 border border-vx-divider bg-vx-surface text-vx-heading disabled:opacity-35"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={futureLayers.length === 0}
                    title="Redo"
                    className="p-1.5 border border-vx-divider bg-vx-surface text-vx-heading disabled:opacity-35"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 3D Interactive Viewport + Drag Drop Zone */}
              <div
                ref={stageRef}
                onDragOver={(e) => {
                  if (
                    e.dataTransfer.types.includes("application/x-vybex-design") ||
                    e.dataTransfer.types.includes("application/x-vybex-sticker")
                  ) {
                    e.preventDefault();
                    setCanvasDropActive(true);
                  }
                }}
                onDragLeave={() => setCanvasDropActive(false)}
                onDrop={(e) => {
                  setCanvasDropActive(false);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const dx = Number(Math.max(0.18, Math.min(0.82, (e.clientX - rect.left) / rect.width)).toFixed(3));
                  const dy = Number(Math.max(0.18, Math.min(0.82, (e.clientY - rect.top) / rect.height)).toFixed(3));
                  const rawDesign = e.dataTransfer.getData("application/x-vybex-design");
                  if (rawDesign) {
                    e.preventDefault();
                    try {
                      handleSelectDesign(JSON.parse(rawDesign) as DesignAsset, dx, dy);
                    } catch { /* ignore */ }
                    return;
                  }
                  const rawSticker = e.dataTransfer.getData("application/x-vybex-sticker");
                  if (rawSticker) {
                    e.preventDefault();
                    try {
                      handleAddSticker(JSON.parse(rawSticker) as (typeof STUDIO_STICKERS)[number], dx, dy);
                    } catch { /* ignore */ }
                  }
                }}
                className={`border p-4 sm:p-6 shadow-pearl transition-colors duration-200 ${
                  isDarkGarment
                    ? "border-[#E4E4C7] vx-stage-black text-[#1F1A14]"
                    : "border-[#1E3A6D] vx-stage-white text-[#F1F5F9]"
                } ${
                  canvasDropActive ? "ring-2 ring-vx-accent" : ""
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider mb-2">
                  <span className={isDarkGarment ? "text-[#4B3F31]" : "text-[#CBD5E1]"}>
                    USE FRONT / BACK BUTTONS · CLICK STICKER FOR CONTROLS
                  </span>
                  {selectedProduct && selectedVariant && (
                    <div
                      draggable
                      onDragStart={(e) => {
                        const draft = buildDraft();
                        if (!draft) return;
                        e.dataTransfer.setData(
                          "application/x-vybex-bag-item",
                          JSON.stringify({
                            productId: draft.productId,
                            productSlug: draft.productSlug,
                            variantId: draft.variantId,
                            productName: draft.productName,
                            sku: draft.sku,
                            colorCode: draft.colorCode,
                            colorName: draft.colorName,
                            fitName: draft.fitName,
                            sizeCode: draft.sizeCode,
                            unitPriceMinor: draft.unitPriceMinor,
                            quantity,
                            isDark: isDarkGarment,
                            fitCode,
                            customConfig,
                            thumbnailDataUrl: captureThumbRef.current?.() ?? null,
                          })
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-vx-accent text-vx-accent-ink border border-vx-accent hover:opacity-90 cursor-grab text-[10px] font-bold"
                    >
                      <ShoppingBag className="w-3 h-3" /> Drag Tee to Bag
                    </div>
                  )}
                </div>

                <div
                  className={`relative w-full ${
                    isFullscreen
                      ? "h-[calc(100vh-140px)] min-h-[460px]"
                      : "h-[420px] sm:h-[500px] lg:h-[calc(100vh-250px)] min-h-[420px]"
                  }`}
                >
                  <Continuous3DStudioStage
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    visualMode={visualMode}
                    targetAngle={targetAngle}
                    allowOrbit={false}
                    zoomScale={1}
                    resetSignal={0}
                    layers={displayLayers}
                    selectedLayerId={selectedLayerId}
                    editable
                    interactivePlacement
                    allowedSurfaces={["front", "back"]}
                    frontZoneSize={frontZoneSize}
                    backZoneSize={backZoneSize}
                    onSelectLayer={handleSelectLayerStable}
                    onMoveLayer={(layerId, surface, xPercent, yPercent) => {
                      const targetSurf: "front" | "back" = surface === "back" ? "back" : "front";
                      const sx = applySnap(xPercent, "X");
                      const sy = applySnap(yPercent, "Y");
                      const zW = targetSurf === "back" ? prodSettings.backZoneWidthCm : prodSettings.frontZoneWidthCm;
                      const zH = targetSurf === "back" ? prodSettings.backZoneHeightCm : prodSettings.frontZoneHeightCm;
                      setLayers((prev) =>
                        prev.map((l) => {
                          if (l.id !== layerId || l.locked) return l;
                          const clamped = clampLayerCenter(sx, sy, l.widthCm, l.heightCm, zW, zH);
                          return {
                            ...l,
                            surface: targetSurf,
                            xPercent: clamped.xPercent,
                            yPercent: clamped.yPercent,
                          };
                        })
                      );
                    }}
                    onUpdateLayer={handleUpdateLayer}
                    onDuplicateLayer={duplicateLayer}
                    onDeleteLayer={handleDeleteLayerStable}
                    onCaptureReady={handleCaptureReady}
                    onDropPayload={(surface, xPercent, yPercent, rawDesign, rawSticker) => {
                      const targetSurf: "front" | "back" = surface === "back" ? "back" : "front";
                      setStudioView(targetSurf);
                      const zoneW = targetSurf === "front" ? prodSettings.frontZoneWidthCm : prodSettings.backZoneWidthCm;
                      const zoneH = targetSurf === "front" ? prodSettings.frontZoneHeightCm : prodSettings.backZoneHeightCm;
                      if (rawDesign) {
                        try {
                          const d = JSON.parse(rawDesign) as DesignAsset;
                          const w = Math.min(zoneW, d.defaultWidthCm || 18);
                          const h = Math.min(zoneH, d.defaultHeightCm || 18);
                          addOrReplaceGraphic(
                            {
                              name: d.title,
                              kind: "design",
                              surface: targetSurf,
                              widthCm: w,
                              heightCm: h,
                              defaultWidthCm: w,
                              defaultHeightCm: h,
                              src: d.filePath,
                              designSlug: d.slug,
                              hasAlpha: true,
                            },
                            xPercent,
                            yPercent
                          );
                        } catch { /* ignore */ }
                        return;
                      }
                      if (rawSticker) {
                        try {
                          const st = JSON.parse(rawSticker) as (typeof STUDIO_STICKERS)[number];
                          const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(st.svg)}`;
                          const sz = Math.round(zoneW * 0.22 * 10) / 10;
                          addOrReplaceGraphic(
                            {
                              name: st.title,
                              kind: "sticker",
                              surface: targetSurf,
                              widthCm: sz,
                              heightCm: sz,
                              defaultWidthCm: sz,
                              defaultHeightCm: sz,
                              src,
                              designSlug: st.id,
                              hasAlpha: true,
                            },
                            xPercent,
                            yPercent
                          );
                        } catch { /* ignore */ }
                      }
                    }}
                  />
                  {alignmentHint && (
                    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-vx-accent text-vx-accent-ink font-mono text-[10px] font-bold uppercase tracking-wider">
                      {alignmentHint}
                    </div>
                  )}
                  {undoToast && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full border border-vx-divider bg-vx-surface-elevated/95 px-4 py-2 font-mono text-xs text-vx-text shadow-xl"
                    >
                      <span>{undoToast}</span>
                      <button
                        type="button"
                        onClick={() => {
                          handleUndo();
                          setUndoToast(null);
                          if (undoToastTimerRef.current) clearTimeout(undoToastTimerRef.current);
                        }}
                        className="font-bold text-vx-heading underline underline-offset-2 hover:opacity-80"
                      >
                        Undo
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Quality Checker */}
              <div className="bg-vx-surface-elevated border border-vx-divider p-4 space-y-2 text-xs">
                <div className="flex justify-between font-mono font-bold uppercase text-vx-heading">
                  <span>Print Quality Check ({activeSide})</span>
                  <span className="text-vx-muted font-normal">
                    {surfaceQualityReport.dpi.effectiveDpi} DPI · Roll {prodSettings.dtfRollWidthCm} cm
                  </span>
                </div>
                {surfaceQualityReport.hasContent && (
                  <p className="text-vx-muted">{surfaceQualityReport.dpi.message}</p>
                )}
                {boundaryWarning && (
                  <div className="flex items-start gap-2 text-amber-900 bg-amber-50 border border-amber-300 p-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{boundaryWarning}</span>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: STICKERS & LAYER CONTROLS ONLY (5 cols) */}
            <div className="lg:col-span-5 space-y-4 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1">

              {/* Editor Tabs (Collection | Stickers | Text | Layers) */}
              <div className="bg-vx-surface-elevated border border-vx-divider overflow-visible">
                <div
                  role="tablist"
                  aria-label="Design editing tools"
                  className="grid grid-cols-4 border-b border-vx-divider bg-vx-surface"
                >
                  {[
                    { id: "collection", label: "Collection", icon: Palette },
                    { id: "stickers", label: "Stickers", icon: Layers },
                    { id: "text", label: "Text", icon: Type },
                    { id: "layers", label: `Layers (${layers.length})`, icon: Layers },
                  ].map((t, idx) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        data-no-star-border="true"
                        aria-selected={active}
                        onClick={() => setActiveTab(t.id as typeof activeTab)}
                        className={`no-pill h-[56px] px-1.5 font-mono text-[10px] uppercase tracking-wider flex flex-col items-center justify-center gap-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-vx-accent ${
                          idx > 0 ? "border-l border-vx-divider" : ""
                        } ${
                          active
                            ? "border-b-vx-accent bg-vx-accent text-vx-accent-ink font-bold"
                            : "border-b-transparent bg-transparent text-vx-muted hover:bg-vx-surface-elevated hover:text-vx-heading"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-full leading-none">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 space-y-4">
                  {replaceTargetId && (
                    <div className="bg-blue-50 border border-blue-400 text-blue-900 px-3 py-2 text-xs font-mono flex items-center justify-between">
                      <span>Replacing selected design (position &amp; size preserved)</span>
                      <button type="button" onClick={() => setReplaceTargetId(null)} className="underline">
                        Cancel
                      </button>
                    </div>
                  )}

                  {activeTab === "collection" && (
                    <div className="space-y-3">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-vx-accent-secondary font-bold">
                        VYBEX PRE-DESIGNED COLLECTION &amp; UPLOAD ({activeSide})
                      </div>
                      <input
                        ref={fileInputRef}
                        id="studio-upload-input"
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.svg"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <label
                        htmlFor="studio-upload-input"
                        className="flex items-center justify-center gap-2 border-2 border-dashed border-vx-divider hover:border-vx-input-border text-vx-heading p-3 cursor-pointer font-mono text-xs"
                      >
                        <Upload className="w-4 h-4" />
                        {uploading ? "Inspecting…" : `Upload Artwork (${activeSide})`}
                      </label>
                      {uploadError && <p className="text-xs text-red-700">{uploadError}</p>}

                      <div className="flex gap-2">
                        <select
                          value={collectionCat}
                          onChange={(e) => setCollectionCat(e.target.value)}
                          className="border border-vx-input-border bg-vx-surface text-vx-text px-2 py-1.5 text-xs flex-1"
                        >
                          {PRE_DESIGNED_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="search"
                          value={designFilter}
                          onChange={(e) => setDesignFilter(e.target.value)}
                          placeholder="Search…"
                          className="border border-vx-input-border bg-vx-surface text-vx-text px-2 py-1.5 text-xs w-28"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
                        {filteredDesigns.map((d) => (
                          <div key={d.id} className="border border-vx-divider bg-vx-surface p-2 space-y-1.5">
                            <div
                              draggable
                              onDragStart={(e) =>
                                e.dataTransfer.setData("application/x-vybex-design", JSON.stringify(d))
                              }
                              className="aspect-square bg-[#15151C] p-2 flex items-center justify-center cursor-grab"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={d.filePath} alt={d.title} className="w-full h-full object-contain" />
                            </div>
                            <div className="font-mono text-[10px] font-bold text-vx-heading truncate">{d.title}</div>
                            <div className="font-mono text-[9px] text-vx-muted">{d.category}</div>
                            <button
                              type="button"
                              onClick={() => handleSelectDesign(d)}
                              className="w-full py-1.5 bg-vx-accent text-vx-accent-ink font-mono text-[9px] uppercase tracking-wider hover:opacity-90"
                            >
                              SELECT DESIGN
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === "stickers" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-vx-heading">
                          Add sticker ({activeSide})
                        </span>
                        <span className="font-mono text-[10px] text-vx-muted">
                          {STUDIO_STICKERS.length} stickers
                        </span>
                      </div>
                      <p className="text-xs text-vx-muted">
                        Click or drag any sticker onto the {activeSide} of the shirt. Select a placed sticker to resize, rotate, or delete it.
                      </p>
                      <div className="max-h-[360px] overflow-y-auto overflow-x-hidden pr-1 overscroll-contain">
                        <div
                          className="grid gap-2"
                          style={{ gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))" }}
                        >
                          {STUDIO_STICKERS.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              draggable
                              title={st.title}
                              aria-label={`Add ${st.title} sticker`}
                              onDragStart={(e) => {
                                e.dataTransfer.setData("application/x-vybex-sticker", JSON.stringify(st));
                                e.dataTransfer.effectAllowed = "copy";
                                if (typeof document !== "undefined") {
                                  const ghost = document.createElement("div");
                                  ghost.style.position = "fixed";
                                  ghost.style.top = "-9999px";
                                  ghost.style.left = "-9999px";
                                  ghost.style.width = "64px";
                                  ghost.style.height = "64px";
                                  ghost.style.padding = "6px";
                                  ghost.style.borderRadius = "10px";
                                  ghost.style.background = "#14171D";
                                  ghost.style.border = "1px solid #D4B475";
                                  ghost.style.display = "flex";
                                  ghost.style.alignItems = "center";
                                  ghost.style.justifyContent = "center";
                                  ghost.style.pointerEvents = "none";
                                  ghost.innerHTML = st.svg;
                                  document.body.appendChild(ghost);
                                  e.dataTransfer.setDragImage(ghost, 32, 32);
                                  window.requestAnimationFrame(() => {
                                    if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
                                  });
                                }
                              }}
                              onClick={() => handleAddSticker(st)}
                              data-no-star-border="true"
                              className="no-pill group relative aspect-square overflow-hidden box-border rounded-[6px] border border-[#2C2C3A] bg-[#15151C] p-1.5 flex flex-col items-center justify-between cursor-grab active:cursor-grabbing hover:border-[#D4B475] focus:outline-none focus:ring-2 focus:ring-[#D4B475]/60 transition-colors"
                              style={{ borderRadius: "6px" }}
                            >
                              <div
                                draggable={false}
                                className="pointer-events-none flex-[0_0_62%] w-full p-1.5 flex items-center justify-center transition-transform group-hover:scale-[1.04]"
                                dangerouslySetInnerHTML={{ __html: st.svg }}
                              />
                              <span className="pointer-events-none w-full truncate text-center font-mono text-[9px] leading-tight text-zinc-200">
                                {st.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "text" && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="vybex-text-layer-input"
                          className="font-mono text-[10px] uppercase tracking-wider font-bold text-vx-heading"
                        >
                          Add text ({activeSide})
                        </label>
                        {selectedLayer?.kind === "text" && (
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-vx-heading font-semibold">
                            Editing selected text
                          </span>
                        )}
                      </div>

                      {/* Row 1: Text input + clearly labeled Add text CTA */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          id="vybex-text-layer-input"
                          type="text"
                          value={newTextCopy}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setNewTextCopy(nextVal);
                            if (selectedLayer && selectedLayer.kind === "text" && !selectedLayer.locked) {
                              handleUpdateLayer(
                                selectedLayer.id,
                                {
                                  text: nextVal,
                                  name: `Text: ${nextVal.trim().slice(0, 14) || "Text"}`,
                                },
                                false
                              );
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && newTextCopy.trim()) {
                              e.preventDefault();
                              handleAddTextLayer();
                            }
                          }}
                          placeholder="Enter text for your shirt…"
                          aria-label="Text layer copy"
                          className="no-pill flex-1 min-w-0 h-[40px] rounded-[10px] border border-vx-input-border bg-vx-surface px-3 text-sm text-vx-text placeholder:text-vx-muted focus:border-vx-accent focus:bg-vx-surface-elevated outline-none transition-colors"
                        />

                        <button
                          type="button"
                          disabled={!newTextCopy.trim()}
                          onClick={handleAddTextLayer}
                          title={
                            newTextCopy.trim()
                              ? `Add text to ${activeSide}`
                              : "Type text first to enable Add text"
                          }
                          aria-label={`Add text layer (${activeSide === "front" ? "Front" : "Back"})`}
                          className="no-pill h-[40px] px-4 rounded-[10px] shrink-0 bg-vx-accent text-vx-accent-ink font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add text</span>
                        </button>
                      </div>

                      {!newTextCopy.trim() && (
                        <p className="text-[11px] text-vx-muted leading-snug -mt-1">
                          Type a phrase above, pick a text colour and font, then click Add text.
                        </p>
                      )}

                      {/* Row 2: Font Style & Family (equal-height responsive grid) */}
                      <FontMenu
                        className="w-full"
                        selectedFont={selectedLayer?.kind === "text" ? selectedLayer.fontFamily ?? selectedFont : selectedFont}
                        previewText={newTextCopy || (selectedLayer?.kind === "text" ? selectedLayer.text || "" : "")}
                        onSelectFont={handleSelectFont}
                        onPreviewFont={setPreviewFont}
                      />

                      {/* Row 3: Text colour (portaled flip-up popover) + Thickness control */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-vx-divider">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-vx-muted shrink-0">
                            Text colour
                          </span>
                          <button
                            ref={colorTriggerRef}
                            type="button"
                            aria-label={`Text colour: ${activeTextSwatch?.label ?? activeTextColor}`}
                            aria-haspopup="dialog"
                            aria-expanded={colorPopoverOpen}
                            title={`Text colour (${activeTextSwatch ? `${activeTextSwatch.label} · ` : ""}${activeTextColor})`}
                            onClick={() => {
                              setColorPopoverOpen((prev) => {
                                const next = !prev;
                                if (next) updateColorPopoverPos();
                                return next;
                              });
                            }}
                            className="no-pill h-[38px] px-2.5 rounded-[6px] border border-vx-input-border bg-vx-surface hover:border-vx-accent inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
                          >
                            <span
                              className={`w-5 h-5 rounded-full shrink-0 border ${
                                activeTextColor.toLowerCase() === "#ffffff"
                                  ? "border-vx-input-border"
                                  : "border-vx-divider"
                              }`}
                              style={{ backgroundColor: activeTextColor }}
                            />
                            <span className="font-mono text-[10.5px] font-semibold text-vx-heading whitespace-nowrap">
                              {activeTextSwatch?.label ?? activeTextColor.toUpperCase()}
                            </span>
                          </button>

                          {portalMounted && colorPopoverOpen
                            ? createPortal(
                                <div
                                  ref={colorPopoverRef}
                                  role="dialog"
                                  aria-label="Pick text colour"
                                  style={{
                                    position: "fixed",
                                    top: `${colorPopoverPos.top}px`,
                                    left: `${colorPopoverPos.left}px`,
                                    zIndex: 9999,
                                    width: "248px",
                                    maxHeight: "calc(100vh - 20px)",
                                    overflowY: "auto",
                                  }}
                                  className="max-w-[calc(100vw-20px)] rounded-2xl border border-white/15 bg-[#12141A]/98 p-3 text-[#f5f5f5] shadow-[0_22px_50px_-12px_rgba(0,0,0,0.85)] space-y-2.5 backdrop-blur-xl"
                                >
                                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                                    <div className="min-w-0">
                                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-zinc-400">
                                        Text colour
                                      </span>
                                      <span className="block font-mono text-[11px] font-bold text-[#D4B475] truncate">
                                        {activeTextSwatch?.label ?? "Custom"} · {activeTextColor.toUpperCase()}
                                      </span>
                                    </div>
                                    <input
                                      type="color"
                                      aria-label="Custom text colour hex picker"
                                      value={activeTextColor}
                                      onChange={(e) => {
                                        const hex = e.target.value;
                                        setNewTextColor(hex);
                                        if (selectedLayer?.kind === "text" && !selectedLayer.locked) {
                                          handleUpdateLayer(selectedLayer.id, { colorHex: hex }, true);
                                        }
                                      }}
                                      className="w-8 h-7 rounded-md border border-white/25 bg-transparent cursor-pointer shrink-0"
                                    />
                                  </div>

                                  <div className="grid grid-cols-6 gap-2">
                                    {TEXT_COLOR_SWATCHES.map((sw) => {
                                      const selected =
                                        activeTextColor.toLowerCase() === sw.hex.toLowerCase();
                                      return (
                                        <button
                                          key={sw.hex}
                                          type="button"
                                          data-no-star-border="true"
                                          title={`${sw.label} (${sw.hex})`}
                                          aria-label={`${sw.label} (${sw.hex})`}
                                          aria-pressed={selected}
                                          onClick={() => {
                                            setNewTextColor(sw.hex);
                                            if (selectedLayer?.kind === "text" && !selectedLayer.locked) {
                                              handleUpdateLayer(selectedLayer.id, { colorHex: sw.hex }, true);
                                            }
                                          }}
                                          className={`no-pill w-7 h-7 rounded-full border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B475] ${
                                            selected
                                              ? "border-[#D4B475] ring-2 ring-[#D4B475] ring-offset-2 ring-offset-[#15151C]"
                                              : sw.dark
                                                ? "border-white/55 ring-1 ring-inset ring-white/25"
                                                : "border-black/20"
                                          }`}
                                          style={{ backgroundColor: sw.hex }}
                                        />
                                      );
                                    })}
                                  </div>

                                  <p className="font-mono text-[9.5px] text-zinc-400 leading-snug">
                                    Pick a preset print ink or use the custom swatch picker above.
                                  </p>
                                </div>,
                                document.body
                              )
                            : null}
                        </div>

                        <ThicknessControl
                          fontFamily={selectedLayer?.kind === "text" ? selectedLayer.fontFamily ?? selectedFont : selectedFont}
                          value={selectedLayer?.kind === "text" ? selectedLayer.thickness ?? newTextThickness : newTextThickness}
                          onPreview={setPreviewThickness}
                          onChange={handleChangeThickness}
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === "layers" && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-vx-heading">
                          Layers ({layers.length})
                        </span>
                        <span className="font-mono text-[10px] text-vx-muted">
                          Front: {layers.filter((l) => l.surface === "front").length} · Back:{" "}
                          {layers.filter((l) => l.surface === "back").length}
                        </span>
                      </div>
                      {layers.length >= 2 && (
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-vx-divider font-mono text-[10px]">
                          <span className="text-vx-muted">
                            Tick 2+ layers to group ({checkedLayerIds.length} checked)
                          </span>
                          <button
                            type="button"
                            disabled={checkedLayerIds.length < 2}
                            onClick={groupCheckedLayers}
                            className="no-pill inline-flex items-center gap-1 px-2.5 py-1 rounded border border-vx-accent bg-vx-accent text-vx-accent-ink disabled:opacity-35 uppercase"
                          >
                            <Group className="w-3 h-3" /> Group Selected
                          </button>
                        </div>
                      )}
                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        {layers.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-vx-divider bg-vx-surface/70 p-4 text-center space-y-1">
                            <p className="font-mono text-[11px] font-bold uppercase text-vx-heading">
                              No layers on this shirt yet
                            </p>
                            <p className="text-xs text-vx-muted">
                              Use Collection, Stickers, or Text to place artwork on the front or back.
                            </p>
                          </div>
                        ) : (
                          layers.map((l, idx) => (
                            <div
                              key={l.id}
                              onClick={() => {
                                setSelectedLayerId(l.id);
                                setStudioView(l.surface === "back" ? "back" : "front");
                              }}
                              className={`border p-2.5 text-xs space-y-1.5 cursor-pointer ${
                                selectedLayerId === l.id
                                  ? "border-vx-accent bg-vx-surface"
                                  : "border-vx-divider bg-vx-surface-elevated"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="checkbox"
                                  checked={checkedLayerIds.includes(l.id)}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) =>
                                    setCheckedLayerIds((prev) =>
                                      e.target.checked
                                        ? [...prev, l.id]
                                        : prev.filter((x) => x !== l.id)
                                    )
                                  }
                                  aria-label={`Select ${l.name} for grouping`}
                                  className="accent-vx-accent"
                                />
                                <input
                                  type="text"
                                  value={l.name}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) =>
                                    commitLayers((prev) =>
                                      prev.map((x) =>
                                        x.id === l.id ? { ...x, name: e.target.value } : x
                                      )
                                    )
                                  }
                                  className="font-mono font-bold text-xs text-vx-heading bg-transparent border-b border-transparent focus:border-vx-input-border outline-none flex-1 min-w-0"
                                />
                                {l.groupId && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      ungroupByGroupId(l.groupId!);
                                    }}
                                    title="Ungroup"
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-mono text-[9px] uppercase rounded"
                                  >
                                    <Ungroup className="w-2.5 h-2.5" /> Group
                                  </button>
                                )}
                                <span className="font-mono text-[9px] uppercase text-vx-muted shrink-0">
                                  {l.surface}
                                </span>
                              </div>
                              <div
                                className="flex items-center gap-1.5 font-mono text-[10px]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    commitLayers((prev) =>
                                      prev.map((x) =>
                                        x.id === l.id ? { ...x, visible: !x.visible } : x
                                      )
                                    )
                                  }
                                  title="Show/Hide"
                                  className="p-1 border border-vx-divider text-vx-heading"
                                >
                                  {l.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    commitLayers((prev) =>
                                      prev.map((x) =>
                                        x.id === l.id ? { ...x, locked: !x.locked } : x
                                      )
                                    )
                                  }
                                  title="Lock/Unlock"
                                  className="p-1 border border-vx-divider text-vx-heading"
                                >
                                  {l.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === layers.length - 1}
                                  onClick={() => moveLayerOrder(l.id, "up")}
                                  title="Bring Forward"
                                  className="p-1 border border-vx-divider text-vx-heading disabled:opacity-35"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveLayerOrder(l.id, "down")}
                                  title="Send Backward"
                                  className="p-1 border border-vx-divider text-vx-heading disabled:opacity-35"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateLayer(l.id)}
                                  title="Duplicate"
                                  className="p-1 border border-vx-divider text-vx-heading"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeLayer(l.id)}
                                  title="Delete"
                                  className="p-1 border border-red-300 text-red-700 ml-auto"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      {layers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("Reset all stickers and artwork on this garment?")) {
                              commitLayers(() => []);
                              setSelectedLayerId(null);
                            }
                          }}
                          className="w-full py-2 border border-vx-divider bg-vx-surface text-vx-heading font-mono text-[10px] uppercase hover:border-vx-input-border"
                        >
                          Clear All Stickers
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>



              {/* Step 1 Primary CTA: Proceed to Colour, Size & Add to Cart */}
              <div className="bg-vx-surface-elevated border border-vx-divider p-4 space-y-2.5">
                {savedNotice && (
                  <div className="p-2 bg-emerald-500/10 border border-emerald-600/40 text-vx-text text-xs font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                    {savedNotice}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setEditorStep("setup")}
                  className="no-pill w-full py-3.5 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Next: shirt colour &amp; size <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] font-mono text-vx-muted text-center">
                  Pick shirt colour, fit &amp; size in the next step before adding to cart.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Before / After Comparison Modal */}
      {showCompareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowCompareModal(false)}
        >
          <div
            className="bg-vx-surface border border-vx-divider shadow-elevated rounded-2xl max-w-4xl w-full p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-vx-divider pb-3">
              <h2 className="font-display text-2xl font-bold text-vx-heading">
                Before &amp; After Studio Comparison
              </h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-3.5 py-1.5 border border-vx-divider bg-vx-surface-elevated hover:border-vx-input-border font-mono text-xs uppercase text-vx-heading transition-colors"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="border border-vx-divider rounded-xl bg-vx-surface-elevated p-4 shadow-editorial">
                <div className="font-mono text-xs uppercase text-vx-muted mb-2">
                  Before: Original {colorCode === "black" ? "BLACK" : "WHITE"} Tee
                </div>
                <div
                  className={`h-72 rounded-lg border overflow-hidden ${
                    isDarkGarment
                      ? "vx-stage-black border-[#E4E4C7]"
                      : "vx-stage-white border-[#1E3A6D]"
                  }`}
                >
                  <RealisticTeeStudio
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    activeSide={activeSide}
                    visualMode="realistic"
                  />
                </div>
              </div>
              <div className="border border-vx-accent rounded-xl bg-vx-surface-elevated p-4 shadow-editorial">
                <div className="font-mono text-xs uppercase text-vx-heading font-bold mb-2">
                  After: Your Customized VYBEX Design ({activeSide})
                </div>
                <div
                  className={`h-72 rounded-lg border overflow-hidden ${
                    isDarkGarment
                      ? "vx-stage-black border-[#E4E4C7]"
                      : "vx-stage-white border-[#1E3A6D]"
                  }`}
                >
                  <RealisticTeeStudio
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    activeSide={activeSide}
                    visualMode="realistic"
                    frontConfig={customConfig.front}
                    backConfig={customConfig.back}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
