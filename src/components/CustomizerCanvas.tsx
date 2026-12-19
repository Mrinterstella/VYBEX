"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  Crop,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Grid,
  Group,
  Heart,
  Layers,
  Lock,
  Magnet,
  Move,
  Redo2,
  RotateCcw,
  RotateCw,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  DEFAULT_DTF_SETTINGS,
  evaluateSideQuality,
  type DtfRollSettingsSnapshot,
} from "@/lib/dtf-client";
import { CUSTOMIZER_FONTS } from "@/lib/constants";
import {
  createDefaultCustomConfig,
  type PrintSide,
  type StudioLayerItem,
  type TShirtCustomConfig,
} from "@/lib/types";
import {
  calculateUnitPriceMinor,
  formatMoney,
} from "@/lib/pricing";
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
import type { GarmentAnglePreset } from "@/components/three/Continuous3DStudioGarment";
import { STUDIO_DRAFT_KEY, type StudioReviewDraft } from "@/lib/studio-draft";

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
    title: "VYBEX Telemetry",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" fill="none" stroke="#5B8FCB" stroke-width="4"/><text x="60" y="58" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-weight="bold" font-size="22">VYBEX</text><text x="60" y="80" text-anchor="middle" fill="#5B8FCB" font-family="monospace" font-size="11">STUDIO // 01</text></svg>`,
  },
  {
    id: "sticker-crosshair",
    title: "Chrome Crosshair",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#D4D7DF" stroke-width="3"/><line x1="60" y1="6" x2="60" y2="114" stroke="#5B8FCB" stroke-width="2"/><line x1="6" y1="60" x2="114" y2="60" stroke="#5B8FCB" stroke-width="2"/><circle cx="60" cy="60" r="10" fill="#5B8FCB"/></svg>`,
  },
  {
    id: "sticker-meridian",
    title: "Studio Meridian",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="none" stroke="#FFFFFF" stroke-width="3"/><ellipse cx="60" cy="60" rx="22" ry="46" fill="none" stroke="#5B8FCB" stroke-width="2.5"/><line x1="14" y1="60" x2="106" y2="60" stroke="#FFFFFF" stroke-width="2"/></svg>`,
  },
];

type StudioView = PrintSide | "full";

export default function CustomizerCanvas({
  initialProductSlug,
  initialColorCode,
  initialSizeCode,
}: {
  initialProductSlug?: string;
  initialColorCode?: string;
  initialSizeCode?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshCart } = useCart();
  const { triggerPutInBag, isAnimating } = usePutInBag();
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [designs, setDesigns] = useState<DesignAsset[]>([]);
  const [business, setBusiness] = useState({
    currencyCode: "INR",
    currencySymbol: "₹",
    dualSidePrintFeeMinor: 25000,
  });
  const [prodSettings, setProdSettings] = useState<
    DtfRollSettingsSnapshot & {
      frontZoneWidthCm: number;
      frontZoneHeightCm: number;
      backZoneWidthCm: number;
      backZoneHeightCm: number;
    }
  >({
    ...DEFAULT_DTF_SETTINGS,
    frontZoneWidthCm: 28,
    frontZoneHeightCm: 36,
    backZoneWidthCm: 30,
    backZoneHeightCm: 40,
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Garment controls (STRICT: black | white only)
  const [selectedProductId, setSelectedProductId] = useState("");
  const [colorCode, setColorCode] = useState<"black" | "white">(
    initialColorCode === "white" ? "white" : "black"
  );
  const [fitCode, setFitCode] = useState<"regular">("regular");
  const [sizeCode, setSizeCode] = useState(initialSizeCode || "M");
  const [quantity, setQuantity] = useState(1);

  // Studio view & mode
  const [studioView, setStudioView] = useState<StudioView>("front");
  const activeSide: PrintSide = studioView === "full" ? "front" : studioView;
  const activeSideLabel =
    activeSide === "leftSleeve"
      ? "Left Sleeve"
      : activeSide === "rightSleeve"
        ? "Right Sleeve"
        : activeSide === "front"
          ? "Front"
          : "Back";
  const [visualMode, setVisualMode] = useState<GarmentVisualMode>("realistic");
  const [zoomScale, setZoomScale] = useState(1);
  const [resetCamSignal, setResetCamSignal] = useState(0);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Multi-layer state + Undo/Redo stacks
  const [layers, setLayers] = useState<StudioLayerItem[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [rightsDeclared, setRightsDeclared] = useState(false);
  const [printNotes, setPrintNotes] = useState("");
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
    "collection" | "stickers" | "text" | "layers" | "pose"
  >("collection");
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [collectionCat, setCollectionCat] = useState("All");
  const [designFilter, setDesignFilter] = useState("");
  const [newTextCopy, setNewTextCopy] = useState("");
  const [newTextFont, setNewTextFont] = useState("Space Grotesk");
  const [newTextColor, setNewTextColor] = useState("#5B8FCB");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [canvasDropActive, setCanvasDropActive] = useState(false);

  // Studio alignment, grouping, backend closet & cart editing state
  const [snapCenter, setSnapCenter] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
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
          setColorCode(String(item.colorCode).toLowerCase().includes("w") ? "white" : "black");
          setFitCode("regular");
          setSizeCode(item.sizeCode || "M");
          if (item.customConfig) {
            setRightsDeclared(Boolean(item.customConfig.rightsDeclared));
            setPrintNotes(item.customConfig.customerPrintNotes || "");
            const restored = extractLayersFromConfig(item.customConfig);
            setLayers(restored);
            if (restored[0]) setSelectedLayerId(restored[0].id);
          }
          setSaveStatus("saved");
          hydratedRef.current = true;
        })
        .catch(() => {});
      return;
    }

    if (editCartParam) {
      fetch("/api/cart", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          const items = j?.data?.items;
          if (!Array.isArray(items)) return;
          const target = items.find((it: { id: string }) => it.id === editCartParam);
          if (!target) return;
          setEditingCartItemId(target.id);
          setDesignTitle(`${target.product?.name || "Bag Item"} (Edited)`);
          if (target.productId) setSelectedProductId(target.productId);
          const cc = String(target.variant?.color?.code || "").toLowerCase();
          setColorCode(cc.includes("w") ? "white" : "black");
          setFitCode("regular");
          if (target.variant?.size?.code) setSizeCode(target.variant.size.code);
          if (target.quantity) setQuantity(target.quantity);
          if (target.customConfig) {
            setRightsDeclared(Boolean(target.customConfig.rightsDeclared));
            setPrintNotes(target.customConfig.customerPrintNotes || "");
            const restored = extractLayersFromConfig(target.customConfig);
            setLayers(restored);
            if (restored[0]) setSelectedLayerId(restored[0].id);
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
          setColorCode(draft.colorCode === "white" ? "white" : "black");
          setFitCode("regular");
          setSizeCode(draft.sizeCode);
          setQuantity(draft.quantity);
          setRightsDeclared(Boolean(draft.customConfig.rightsDeclared));
          setPrintNotes(draft.customConfig.customerPrintNotes || "");
          const restored = extractLayersFromConfig(draft.customConfig);
          setLayers(restored);
          if (restored[0]) setSelectedLayerId(restored[0].id);
          hydratedRef.current = true;
        }
      } catch {
        // ignore
      }
    }
  }, [searchParams]);

  // Load catalog & designs
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/catalog", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error || "Failed to load catalog.");
        }
        const d = json.data;
        const loadedProducts: Product[] = d.products ?? [];
        setProducts(loadedProducts);
        setDesigns(d.designs ?? []);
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
        if (loadedProducts.length > 0 && !selectedProductId) {
          const match = initialProductSlug
            ? loadedProducts.find(
                (p) => p.slug === initialProductSlug || p.id === initialProductSlug
              )
            : null;
          setSelectedProductId((match ?? loadedProducts[0]).id);
        }
        const designSlugParam = searchParams?.get("design");
        if (
          designSlugParam &&
          !designQueryAppliedRef.current &&
          !searchParams?.get("savedId") &&
          !searchParams?.get("editCartItemId") &&
          !searchParams?.get("resume")
        ) {
          const loadedDesigns: DesignAsset[] = d.designs ?? [];
          const matchedDesign = loadedDesigns.find(
            (item) => item.slug === designSlugParam || item.id === designSlugParam
          );
          if (matchedDesign) {
            designQueryAppliedRef.current = true;
            const w = Math.min(28, matchedDesign.defaultWidthCm || 18);
            const h = Math.min(36, matchedDesign.defaultHeightCm || 18);
            const id = uid("design");
            setDesignTitle(matchedDesign.title);
            setLayers((prev) =>
              prev.length > 0
                ? prev
                : [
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
                  ]
            );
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
  }, [initialProductSlug, selectedProductId, searchParams]);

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
    base.customerPrintNotes = printNotes;
    return buildConfigFromLayers(base, layers);
  }, [layers, rightsDeclared, printNotes]);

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

  const isSleeve = activeSide === "leftSleeve" || activeSide === "rightSleeve";
  const activeZoneW = isSleeve
    ? 12
    : activeSide === "front"
      ? prodSettings.frontZoneWidthCm
      : prodSettings.backZoneWidthCm;
  const activeZoneH = isSleeve
    ? 12
    : activeSide === "front"
      ? prodSettings.frontZoneHeightCm
      : prodSettings.backZoneHeightCm;

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId]
  );

  const surfaceQualityReport = useMemo(() => {
    const sc =
      activeSide === "front"
        ? customConfig.front
        : activeSide === "back"
          ? customConfig.back
          : activeSide === "leftSleeve"
            ? customConfig.leftSleeve ?? customConfig.front
            : customConfig.rightSleeve ?? customConfig.front;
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

  // Add or Replace helper (Replace preserves position & dimensions!)
  const addOrReplaceGraphic = useCallback(
    (item: Omit<StudioLayerItem, "id" | "xPercent" | "yPercent" | "rotationDeg" | "visible" | "locked">, dropX = 0.5, dropY = 0.44) => {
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
        setActiveTab("pose");
        return;
      }

      const id = uid(item.kind);
      commitLayers((prev) => [
        ...prev,
        {
          ...item,
          id,
          xPercent: dropX,
          yPercent: dropY,
          rotationDeg: 0,
          visible: true,
          locked: false,
        },
      ]);
      setSelectedLayerId(id);
    },
    [commitLayers, replaceTargetId]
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
      const w = Math.min(isSleeve ? 9 : 18, activeZoneW);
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

  function handleSelectDesign(d: DesignAsset, dx = 0.5, dy = 0.44) {
    const w = isSleeve ? 8 : Math.min(activeZoneW, d.defaultWidthCm || 18);
    const h = isSleeve ? 8 : Math.min(activeZoneH, d.defaultHeightCm || 18);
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

  function handleAddSticker(st: (typeof STUDIO_STICKERS)[number], dx = 0.5, dy = 0.44) {
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(st.svg)}`;
    const sz = isSleeve ? 7 : 12;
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

  function handleAddTextLayer() {
    if (!newTextCopy.trim()) return;
    const id = uid("txt");
    commitLayers((prev) => [
      ...prev,
      {
        id,
        name: `Text: ${newTextCopy.trim().slice(0, 14)}`,
        kind: "text",
        surface: activeSide,
        xPercent: 0.5,
        yPercent: 0.7,
        widthCm: isSleeve ? 10 : 18,
        heightCm: 4.5,
        defaultWidthCm: 18,
        defaultHeightCm: 4.5,
        rotationDeg: 0,
        visible: true,
        locked: false,
        text: newTextCopy.trim(),
        fontFamily: newTextFont,
        fontWeight: 700,
        colorHex: newTextColor,
        fontSizeCm: isSleeve ? 2.0 : 3.2,
      },
    ]);
    setNewTextCopy("");
    setSelectedLayerId(id);
  }

  function applySnap(val: number, axis: "X" | "Y"): number {
    if (!snapCenter) return val;
    if (Math.abs(val - 0.5) <= 0.025) {
      setAlignmentHint(`Snapped ${axis} Center (50%)`);
      return 0.5;
    }
    setAlignmentHint(null);
    return val;
  }

  function updateSelectedLayer(patch: Partial<StudioLayerItem>) {
    if (!selectedLayerId) return;
    commitLayers((prev) => {
      const target = prev.find((l) => l.id === selectedLayerId);
      if (!target || target.locked) return prev;

      const nextPatch = { ...patch };
      if (typeof nextPatch.xPercent === "number") {
        nextPatch.xPercent = applySnap(nextPatch.xPercent, "X");
      }
      if (typeof nextPatch.yPercent === "number") {
        nextPatch.yPercent = applySnap(nextPatch.yPercent, "Y");
      }

      const dx =
        typeof nextPatch.xPercent === "number" ? nextPatch.xPercent - target.xPercent : 0;
      const dy =
        typeof nextPatch.yPercent === "number" ? nextPatch.yPercent - target.yPercent : 0;
      const grp = target.groupId;

      return prev.map((l) => {
        if (l.id === selectedLayerId) {
          return { ...l, ...nextPatch };
        }
        if (grp && l.groupId === grp && !l.locked && (dx !== 0 || dy !== 0)) {
          return {
            ...l,
            xPercent: Math.max(0.1, Math.min(0.9, Number((l.xPercent + dx).toFixed(3)))),
            yPercent: Math.max(0.1, Math.min(0.9, Number((l.yPercent + dy).toFixed(3)))),
          };
        }
        return l;
      });
    });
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
    commitLayers((prev) => [
      ...prev,
      {
        ...src,
        id: newId,
        groupId: null,
        name: `${src.name} (Copy)`,
        xPercent: Math.min(0.85, src.xPercent + 0.06),
        yPercent: Math.min(0.85, src.yPercent + 0.06),
        locked: false,
      },
    ]);
    setSelectedLayerId(newId);
  }

  function removeLayer(id: string) {
    commitLayers((prev) => prev.filter((l) => l.id !== id));
    setCheckedLayerIds((prev) => prev.filter((cid) => cid !== id));
    if (selectedLayerId === id) setSelectedLayerId(null);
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
      colorName: colorCode === "black" ? "Pure Black" : "Pure White",
      isDark: isDarkGarment,
      fitCode,
      fitName: "Regular Fit",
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
  }, [layers, colorCode, fitCode, sizeCode, designTitle, designCategory, isFavorite]);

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
    if (hasAnyUpload && !rightsDeclared) {
      setCartError("Confirm artwork rights before updating your bag item.");
      return;
    }
    setCartError(null);
    setAddingToCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: editingCartItemId,
          variantId: draft.variantId,
          quantity,
          customConfig,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setCartError(json.error || "Could not update bag item.");
        setAddingToCart(false);
        return;
      }
      await refreshCart();
      setSavedNotice("Bag item updated cleanly.");
      router.push("/cart");
    } catch {
      setCartError("Network error updating bag item.");
    } finally {
      setAddingToCart(false);
    }
  }

  async function handlePutInBag() {
    const draft = buildDraft();
    if (!draft) return;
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

    await triggerPutInBag(
      {
        productName: draft.productName,
        isDark: isDarkGarment,
        fitCode,
        customConfig,
        sourceEl: stageRef.current,
      },
      async () => {
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productId: draft.productId,
              variantId: draft.variantId,
              quantity,
              customConfig,
            }),
          });
          const json = await res.json();
          if (!res.ok || !json.ok) {
            setCartError(json.error || "Could not add to bag.");
            return false;
          }
          await refreshCart();
          return true;
        } catch {
          setCartError("Network error while adding to bag.");
          return false;
        }
      }
    );
    setAddingToCart(false);
  }

  const targetAngle: GarmentAnglePreset =
    studioView === "back"
      ? "back"
      : studioView === "leftSleeve"
        ? "left"
        : studioView === "rightSleeve"
          ? "right"
          : "front";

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
      <div className="min-h-[70vh] flex items-center justify-center bg-pearl font-mono text-xs uppercase text-steel">
        Loading VYBEX 3D Design Studio…
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-obsidian">Studio Unavailable</h1>
        <p className="text-sm text-ash">{catalogError}</p>
        <Link href="/shop" className="inline-block px-6 py-3 bg-obsidian text-pearl font-mono text-xs uppercase">
          Return to Wardrobe
        </Link>
      </div>
    );
  }

  return (
    <div className="vybex-customizer bg-[#FAF7F2] min-h-screen">
      {/* Studio Top Bar */}
      <div className="border-b border-border-light bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#536174]">
                VYBEX 3D Design Studio
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <input
                  type="text"
                  value={designTitle}
                  onChange={(e) => setDesignTitle(e.target.value)}
                  aria-label="Design Name"
                  className="font-display text-xl sm:text-2xl font-bold text-obsidian bg-transparent border-b border-transparent hover:border-border-light focus:border-obsidian outline-none min-w-[200px]"
                />
                <button
                  type="button"
                  onClick={() => setIsFavorite((f) => !f)}
                  aria-label="Toggle Favourite"
                  className={`p-1.5 rounded-full border transition-colors ${
                    isFavorite
                      ? "bg-rose-50 border-rose-300 text-rose-600"
                      : "bg-bone border-border-light text-ash hover:text-obsidian"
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
                        : "border-border-light bg-bone text-steel"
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
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-border-light bg-bone text-obsidian hover:border-obsidian"
              >
                <FolderOpen className="w-3 h-3" /> My Closet
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {(
              [
                ["hologram", "Green Hologram"],
                ["realistic", "Realistic Preview"],
                ["print-area", "Print Areas"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setVisualMode(mode)}
                className={`px-3 py-1.5 border uppercase transition-colors ${
                  visualMode === mode
                    ? mode === "hologram"
                      ? "border-emerald-600 bg-emerald-600 text-white font-bold"
                      : "border-obsidian bg-obsidian text-pearl font-bold"
                    : "border-border-light bg-bone text-obsidian hover:border-obsidian"
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle alignment grid overlay"
              className={`px-2.5 py-1.5 border uppercase inline-flex items-center gap-1 ${
                showGrid
                  ? "border-obsidian bg-obsidian text-pearl"
                  : "border-border-light bg-bone text-obsidian"
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              type="button"
              onClick={() => setSnapCenter((s) => !s)}
              title="Toggle center snap"
              className={`px-2.5 py-1.5 border uppercase inline-flex items-center gap-1 ${
                snapCenter
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-border-light bg-bone text-obsidian"
              }`}
            >
              <Magnet className="w-3.5 h-3.5" /> Snap
            </button>
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-3 py-1.5 border border-obsidian bg-white text-obsidian uppercase hover:bg-off-white"
            >
              Before / After
            </button>
          </div>
        </div>
        {editingCartItemId && (
          <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-center font-mono text-[11px] text-amber-900">
            Editing item from your Shopping Bag — click &ldquo;Update Item in Bag&rdquo; when finished to keep your cart synced.
          </div>
        )}
      </div>

      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: LARGE FULL-HEIGHT 3D GARMENT PREVIEW (7 cols) */}
          <div className="min-w-0 lg:col-span-7 space-y-3 lg:sticky lg:top-20">
            <div className="bg-white border border-border-light p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["front", "Front (0°)"],
                    ["rightSleeve", "R Sleeve (+90°)"],
                    ["back", "Back (180°)"],
                    ["leftSleeve", "L Sleeve (-90°)"],
                    ["full", "Full Garment"],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setStudioView(v)}
                    className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase ${
                      studioView === v
                        ? "border-obsidian bg-obsidian text-pearl font-bold"
                        : "border-border-light bg-bone text-obsidian hover:border-obsidian"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={pastLayers.length === 0}
                  title="Undo"
                  className="p-1.5 border border-border-light bg-bone disabled:opacity-35"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={futureLayers.length === 0}
                  title="Redo"
                  className="p-1.5 border border-border-light bg-bone disabled:opacity-35"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                  className="p-1.5 border border-border-light bg-bone"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
                  className="p-1.5 border border-border-light bg-bone"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomScale(1);
                    setResetCamSignal((n) => n + 1);
                  }}
                  className="px-2 py-1 border border-border-light bg-bone font-mono text-[10px] uppercase"
                >
                  Reset Cam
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
              className={`border p-4 sm:p-6 shadow-pearl ${
                canvasDropActive ? "ring-2 ring-blue-500" : ""
              } ${
                visualMode === "hologram"
                  ?                   "border-emerald-500/60 bg-charcoal text-pearl"
                  : "border-[#C9D1DB] bg-[linear-gradient(180deg,#EEF1F5_0%,#E1E6EC_100%)] text-obsidian"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider mb-2">
                <span className={visualMode === "hologram" ? "text-emerald-400" : "text-steel"}>
                  {visualMode === "hologram"
                    ? "GREEN HOLOGRAM · BLUE = OCCUPIED ARTWORK"
                    : "DRAG OR SWIPE FOR 360° ROTATION"}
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
                          variantId: draft.variantId,
                          productName: draft.productName,
                          quantity,
                          isDark: isDarkGarment,
                          fitCode,
                          customConfig,
                        })
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-obsidian text-pearl border border-obsidian cursor-grab text-[10px]"
                  >
                    <ShoppingBag className="w-3 h-3 text-acid-lime" /> Drag Tee to Bag
                  </div>
                )}
              </div>

              {studioView === "full" ? (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["front", "Front"],
                      ["back", "Back"],
                      ["leftSleeve", "Left Sleeve"],
                      ["rightSleeve", "Right Sleeve"],
                    ] as const
                  ).map(([s, lbl]) => (
                    <div
                      key={s}
                      onClick={() => setStudioView(s)}
                      className="border border-border-light bg-pearl-studio p-2 cursor-pointer"
                    >
                      <div className="font-mono text-[10px] uppercase text-steel mb-1">{lbl}</div>
                      <div className="h-44">
                        <RealisticTeeStudio
                          isDark={isDarkGarment}
                          fitCode={fitCode}
                          activeSide={s}
                          visualMode={visualMode}
                          frontConfig={customConfig.front}
                          backConfig={customConfig.back}
                          leftSleeveConfig={customConfig.leftSleeve}
                          rightSleeveConfig={customConfig.rightSleeve}
                          showPrintGuide
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="relative h-[420px] sm:h-[500px] lg:h-[calc(100vh-270px)] min-h-[420px] w-full">
                  <Continuous3DStudioStage
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    visualMode={visualMode}
                    targetAngle={targetAngle}
                    zoomScale={zoomScale}
                    resetSignal={resetCamSignal}
                    layers={layers}
                    selectedLayerId={selectedLayerId}
                    interactivePlacement
                    onSelectLayer={(id) => {
                      setSelectedLayerId(id);
                      setActiveTab("pose");
                    }}
                    onMoveLayer={(layerId, surface, xPercent, yPercent) => {
                      setLayers((prev) =>
                        prev.map((l) =>
                          l.id === layerId && !l.locked
                            ? { ...l, surface, xPercent, yPercent }
                            : l
                        )
                      );
                    }}
                    onDropPayload={(surface, xPercent, yPercent, rawDesign, rawSticker) => {
                      setStudioView(surface);
                      if (rawDesign) {
                        try {
                          const d = JSON.parse(rawDesign) as DesignAsset;
                          const w = surface === "leftSleeve" || surface === "rightSleeve" ? 8 : Math.min(activeZoneW, d.defaultWidthCm || 18);
                          const h = surface === "leftSleeve" || surface === "rightSleeve" ? 8 : Math.min(activeZoneH, d.defaultHeightCm || 18);
                          addOrReplaceGraphic(
                            {
                              name: d.title,
                              kind: "design",
                              surface,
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
                          const sz = surface === "leftSleeve" || surface === "rightSleeve" ? 7 : 12;
                          addOrReplaceGraphic(
                            {
                              name: st.title,
                              kind: "sticker",
                              surface,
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
                  {showGrid && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                    >
                      <div className="w-full h-full border border-emerald-400/30 bg-[linear-gradient(to_right,rgba(16,185,129,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,185,129,0.12)_1px,transparent_1px)] bg-[size:32px_32px]" />
                      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-acid-lime/50" />
                      <div className="absolute top-1/2 left-0 right-0 h-px bg-acid-lime/50" />
                    </div>
                  )}
                  {alignmentHint && (
                    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-emerald-700/90 text-white font-mono text-[10px] uppercase tracking-wider">
                      {alignmentHint}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Synchronized 4-Surface Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white border border-border-light p-3">
              {(["front", "back", "leftSleeve", "rightSleeve"] as PrintSide[]).map((surf) => {
                const count = layers.filter((l) => l.surface === surf && l.visible).length;
                return (
                  <button
                    key={surf}
                    type="button"
                    onClick={() => setStudioView(surf)}
                    className={`p-2 border text-center font-mono text-[10px] uppercase transition-colors ${
                      activeSide === surf
                        ? "border-obsidian bg-obsidian text-pearl"
                        : "border-border-light bg-bone text-obsidian hover:border-obsidian"
                    }`}
                  >
                    <div className="font-bold">
                      {surf === "leftSleeve" ? "L Sleeve" : surf === "rightSleeve" ? "R Sleeve" : surf}
                    </div>
                    <div className="text-[10px]">{count} layer(s)</div>
                  </button>
                );
              })}
            </div>

            {/* Quality Checker */}
            <div className="min-w-0 bg-white border border-border-light p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono font-bold uppercase text-obsidian">
                <span className="min-w-0">{`Print Quality Check (${activeSideLabel})`}</span>
                <span className="ml-auto whitespace-nowrap text-ash font-normal">
                  {surfaceQualityReport.dpi.effectiveDpi} DPI · Roll {prodSettings.dtfRollWidthCm} cm
                </span>
              </div>
              {surfaceQualityReport.hasContent && (
                <p className="text-ash">{surfaceQualityReport.dpi.message}</p>
              )}
              {boundaryWarning && (
                <div className="flex items-start gap-2 text-amber-900 bg-amber-50 border border-amber-300 p-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{boundaryWarning}</span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: ORGANIZED EDITING WORKBENCH (5 cols) */}
          <div className="min-w-0 lg:col-span-5 space-y-4 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1">
            {/* Garment Selector (Pure Black / Pure White ONLY) */}
            <div className="bg-white border border-border-light p-5 space-y-3">
              <div className="font-mono text-xs uppercase font-bold text-obsidian">
                Garment Specification
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex gap-1.5">
                  {(["black", "white"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColorCode(c)}
                      aria-pressed={colorCode === c}
                      className={`flex-1 py-2 border font-mono text-[11px] uppercase ${
                        colorCode === c
                          ? "border-obsidian bg-obsidian text-pearl font-bold"
                          : "border-border-light bg-bone text-obsidian"
                      }`}
                    >
                      {c === "black" ? "Pure Black" : "Pure White"}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <div className="flex-1 py-2 border border-acid-lime bg-acid-lime text-obsidian text-center font-mono text-[11px] uppercase font-bold">
                    Regular
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {["S", "M", "L", "XL", "XXL"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSizeCode(s)}
                    aria-pressed={sizeCode === s}
                    className={`py-2 border font-mono text-xs font-bold ${
                      sizeCode === s
                        ? "border-obsidian bg-obsidian text-pearl"
                        : "border-border-light bg-bone text-obsidian"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-3 border-t border-border-light pt-2 font-mono text-[11px] uppercase text-obsidian">
                Quantity
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-24 border border-border-light bg-pearl py-2 px-2 text-center font-mono text-xs text-obsidian"
                  aria-label="Quantity"
                />
              </label>
            </div>

            {/* Editor Tabs */}
            <div className="bg-white border border-border-light overflow-hidden">
              <div className="grid grid-cols-5 border-b border-border-light">
                {[
                  { id: "collection", label: "Collection", icon: Sparkles },
                  { id: "stickers", label: "Stickers", icon: Layers },
                  { id: "text", label: "Text", icon: Type },
                  { id: "layers", label: `Layers (${layers.length})`, icon: Layers },
                  { id: "pose", label: "Edit", icon: Move },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id as typeof activeTab)}
                      className={`min-w-0 px-1 py-2.5 font-mono text-[10px] leading-tight uppercase flex flex-col items-center justify-center gap-1 border-b-2 ${
                        activeTab === t.id
                          ? "border-obsidian bg-obsidian text-pearl font-bold"
                          : "border-transparent text-ash hover:text-obsidian"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="min-w-0 p-4 space-y-4">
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
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#8494A8] font-bold">
                      VYBEX PRE-DESIGNED COLLECTION &amp; UPLOAD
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
                      className="flex min-w-0 items-center justify-center gap-2 border-2 border-dashed border-border-light hover:border-obsidian p-3 cursor-pointer font-mono text-xs text-obsidian text-center"
                    >
                      <Upload className="w-4 h-4" />
                      {uploading ? "Inspecting…" : `Upload Artwork (${activeSideLabel})`}
                    </label>
                    {uploadError && <p className="text-xs text-red-700">{uploadError}</p>}

                    <div className="flex min-w-0 gap-2">
                      <select
                        value={collectionCat}
                        onChange={(e) => setCollectionCat(e.target.value)}
                        className="min-w-0 border border-border-light bg-pearl px-2 py-1.5 text-xs text-obsidian flex-1"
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
                        className="w-28 shrink-0 border border-border-light bg-pearl px-2 py-1.5 text-xs text-obsidian placeholder:text-[#536174]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
                      {filteredDesigns.map((d) => (
                        <div key={d.id} className="min-w-0 border border-border-light bg-pearl p-2 space-y-1.5">
                          <div
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData("application/x-vybex-design", JSON.stringify(d))
                            }
                            className="aspect-square bg-obsidian p-2 flex items-center justify-center cursor-grab"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={d.filePath} alt={d.title} className="w-full h-full object-contain" />
                          </div>
                          <div className="font-mono text-[10px] font-bold truncate">{d.title}</div>
                          <div className="font-mono text-[9px] text-steel">{d.category}</div>
                          <button
                            type="button"
                            onClick={() => handleSelectDesign(d)}
                            className="w-full py-1.5 bg-obsidian text-pearl font-mono text-[9px] uppercase tracking-wider hover:bg-charcoal"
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
                    <p className="text-xs text-ash">
                      Drag onto the 3D garment or click to add an independent sticker to {activeSideLabel}.
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {STUDIO_STICKERS.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("application/x-vybex-sticker", JSON.stringify(st))
                          }
                          onClick={() => handleAddSticker(st)}
                          className="border border-border-light bg-obsidian p-3 flex flex-col items-center gap-2 hover:border-acid-lime"
                        >
                          <div className="w-10 h-10" dangerouslySetInnerHTML={{ __html: st.svg }} />
                          <span className="font-mono text-[9px] text-pearl text-center">{st.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === "text" && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={newTextCopy}
                      onChange={(e) => setNewTextCopy(e.target.value)}
                      placeholder="Enter text layer copy…"
                      className="w-full border border-border-light bg-bone px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newTextFont}
                        onChange={(e) => setNewTextFont(e.target.value)}
                        className="border border-border-light bg-bone px-2 py-2 text-xs"
                      >
                        {CUSTOMIZER_FONTS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="color"
                        value={newTextColor}
                        onChange={(e) => setNewTextColor(e.target.value)}
                        className="w-full h-9 border border-border-light bg-bone"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddTextLayer}
                      className="w-full py-2.5 bg-obsidian text-pearl font-mono text-xs uppercase tracking-wider"
                    >
                      Add Text Layer ({activeSideLabel})
                    </button>
                  </div>
                )}

                {activeTab === "layers" && (
                  <div className="space-y-2">
                    {layers.length >= 2 && (
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-light font-mono text-[10px]">
                        <span className="text-ash">
                          Tick 2+ layers to group ({checkedLayerIds.length} checked)
                        </span>
                        <button
                          type="button"
                          disabled={checkedLayerIds.length < 2}
                          onClick={groupCheckedLayers}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-obsidian bg-obsidian text-pearl disabled:opacity-35 uppercase"
                        >
                          <Group className="w-3 h-3" /> Group Selected
                        </button>
                      </div>
                    )}
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                    {layers.length === 0 ? (
                      <p className="text-xs text-ash">No layers placed yet.</p>
                    ) : (
                      layers.map((l, idx) => (
                        <div
                          key={l.id}
                          onClick={() => {
                            setSelectedLayerId(l.id);
                            setStudioView(l.surface);
                          }}
                          className={`border p-2.5 text-xs space-y-1.5 cursor-pointer ${
                            selectedLayerId === l.id
                              ? "border-obsidian bg-bone"
                              : "border-border-light bg-white"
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
                              className="accent-obsidian"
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
                              className="font-mono font-bold text-xs bg-transparent border-b border-transparent focus:border-obsidian outline-none flex-1 min-w-0"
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
                            <span className="font-mono text-[9px] uppercase text-steel shrink-0">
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
                              className="p-1 border border-border-light"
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
                              className="p-1 border border-border-light"
                            >
                              {l.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              disabled={idx === layers.length - 1}
                              onClick={() => moveLayerOrder(l.id, "up")}
                              title="Bring Forward"
                              className="p-1 border border-border-light disabled:opacity-35"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveLayerOrder(l.id, "down")}
                              title="Send Backward"
                              className="p-1 border border-border-light disabled:opacity-35"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateLayer(l.id)}
                              title="Duplicate"
                              className="p-1 border border-border-light"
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
                  </div>
                )}

                {activeTab === "pose" && (
                  <div className="space-y-3">
                    {!selectedLayer ? (
                      <p className="text-xs text-ash">Select a layer from the Layers tab or add artwork first.</p>
                    ) : selectedLayer.locked ? (
                      <p className="text-xs text-amber-700 font-mono">
                        Layer &ldquo;{selectedLayer.name}&rdquo; is locked. Unlock it in Layers to edit.
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono text-xs font-bold text-obsidian truncate">
                            Editing: {selectedLayer.name}
                          </div>
                          <span className="font-mono text-[10px] text-steel shrink-0">
                            {(selectedLayer.xPercent * activeZoneW).toFixed(1)}×{(selectedLayer.yPercent * activeZoneH).toFixed(1)} cm
                          </span>
                        </div>

                        {/* Smart Alignment + Flip Tools */}
                        <div className="grid grid-cols-5 gap-1.5 font-mono text-[9px] uppercase">
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ xPercent: 0.5 })}
                            title="Center Horizontally"
                            className="py-1.5 border border-border-light bg-bone hover:border-obsidian flex items-center justify-center gap-1"
                          >
                            <AlignHorizontalJustifyCenter className="w-3 h-3" /> Ctr H
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ yPercent: 0.44 })}
                            title="Center Vertically on Chest"
                            className="py-1.5 border border-border-light bg-bone hover:border-obsidian flex items-center justify-center gap-1"
                          >
                            <AlignVerticalJustifyCenter className="w-3 h-3" /> Ctr V
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ xPercent: 0.5, yPercent: 0.44 })}
                            className="py-1.5 border border-border-light bg-bone hover:border-obsidian"
                          >
                            Reset Pos
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ flipX: !selectedLayer.flipX })}
                            className={`py-1.5 border flex items-center justify-center gap-1 ${
                              selectedLayer.flipX
                                ? "border-obsidian bg-obsidian text-pearl"
                                : "border-border-light bg-bone"
                            }`}
                          >
                            <FlipHorizontal2 className="w-3 h-3" /> Flip H
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ flipY: !selectedLayer.flipY })}
                            className={`py-1.5 border flex items-center justify-center gap-1 ${
                              selectedLayer.flipY
                                ? "border-obsidian bg-obsidian text-pearl"
                                : "border-border-light bg-bone"
                            }`}
                          >
                            <FlipVertical2 className="w-3 h-3" /> Flip V
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                          <div>
                            <label className="block text-[10px] uppercase text-steel mb-1">
                              X — {Math.round(selectedLayer.xPercent * 100)}%
                            </label>
                            <input
                              type="range"
                              min={10}
                              max={90}
                              value={Math.round(selectedLayer.xPercent * 100)}
                              onChange={(e) =>
                                updateSelectedLayer({ xPercent: parseInt(e.target.value, 10) / 100 })
                              }
                              className="w-full accent-obsidian"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase text-steel mb-1">
                              Y — {Math.round(selectedLayer.yPercent * 100)}%
                            </label>
                            <input
                              type="range"
                              min={10}
                              max={90}
                              value={Math.round(selectedLayer.yPercent * 100)}
                              onChange={(e) =>
                                updateSelectedLayer({ yPercent: parseInt(e.target.value, 10) / 100 })
                              }
                              className="w-full accent-obsidian"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                          <div>
                            <label className="block text-[10px] uppercase text-steel mb-1">
                              Width — {selectedLayer.widthCm.toFixed(1)} cm
                            </label>
                            <input
                              type="range"
                              min={3}
                              max={Math.max(12, activeZoneW)}
                              step={0.5}
                              value={selectedLayer.widthCm}
                              onChange={(e) =>
                                updateSelectedLayer({ widthCm: parseFloat(e.target.value) })
                              }
                              className="w-full accent-obsidian"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase text-steel mb-1">
                              Height — {selectedLayer.heightCm.toFixed(1)} cm
                            </label>
                            <input
                              type="range"
                              min={3}
                              max={Math.max(12, activeZoneH)}
                              step={0.5}
                              value={selectedLayer.heightCm}
                              onChange={(e) =>
                                updateSelectedLayer({ heightCm: parseFloat(e.target.value) })
                              }
                              className="w-full accent-obsidian"
                            />
                          </div>
                        </div>

                        {/* Non-Destructive Crop Panel */}
                        {selectedLayer.kind !== "text" && (
                          <div className="p-2.5 border border-border-light bg-bone/60 space-y-2 font-mono text-[10px]">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1 font-bold uppercase text-obsidian">
                                <Crop className="w-3 h-3" /> Artwork Crop (Non-Destructive)
                              </span>
                              <button
                                type="button"
                                onClick={() => updateSelectedLayer({ crop: null })}
                                className="underline text-ash hover:text-obsidian uppercase"
                              >
                                Reset Crop
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[9px] text-steel">
                                  Left Trim {Math.round((selectedLayer.crop?.x ?? 0) * 100)}%
                                </label>
                                <input
                                  type="range"
                                  min={0}
                                  max={60}
                                  value={Math.round((selectedLayer.crop?.x ?? 0) * 100)}
                                  onChange={(e) => {
                                    const nx = parseInt(e.target.value, 10) / 100;
                                    const cur = selectedLayer.crop ?? { x: 0, y: 0, w: 1, h: 1 };
                                    updateSelectedLayer({
                                      crop: {
                                        ...cur,
                                        x: nx,
                                        w: Math.max(0.15, Math.min(cur.w, 1 - nx)),
                                      },
                                    });
                                  }}
                                  className="w-full accent-obsidian"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] text-steel">
                                  Top Trim {Math.round((selectedLayer.crop?.y ?? 0) * 100)}%
                                </label>
                                <input
                                  type="range"
                                  min={0}
                                  max={60}
                                  value={Math.round((selectedLayer.crop?.y ?? 0) * 100)}
                                  onChange={(e) => {
                                    const ny = parseInt(e.target.value, 10) / 100;
                                    const cur = selectedLayer.crop ?? { x: 0, y: 0, w: 1, h: 1 };
                                    updateSelectedLayer({
                                      crop: {
                                        ...cur,
                                        y: ny,
                                        h: Math.max(0.15, Math.min(cur.h, 1 - ny)),
                                      },
                                    });
                                  }}
                                  className="w-full accent-obsidian"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] text-steel">
                                  Crop Width {Math.round((selectedLayer.crop?.w ?? 1) * 100)}%
                                </label>
                                <input
                                  type="range"
                                  min={20}
                                  max={100}
                                  value={Math.round((selectedLayer.crop?.w ?? 1) * 100)}
                                  onChange={(e) => {
                                    const nw = parseInt(e.target.value, 10) / 100;
                                    const cur = selectedLayer.crop ?? { x: 0, y: 0, w: 1, h: 1 };
                                    updateSelectedLayer({
                                      crop: {
                                        ...cur,
                                        w: Math.min(nw, 1 - cur.x),
                                      },
                                    });
                                  }}
                                  className="w-full accent-obsidian"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] text-steel">
                                  Crop Height {Math.round((selectedLayer.crop?.h ?? 1) * 100)}%
                                </label>
                                <input
                                  type="range"
                                  min={20}
                                  max={100}
                                  value={Math.round((selectedLayer.crop?.h ?? 1) * 100)}
                                  onChange={(e) => {
                                    const nh = parseInt(e.target.value, 10) / 100;
                                    const cur = selectedLayer.crop ?? { x: 0, y: 0, w: 1, h: 1 };
                                    updateSelectedLayer({
                                      crop: {
                                        ...cur,
                                        h: Math.min(nh, 1 - cur.y),
                                      },
                                    });
                                  }}
                                  className="w-full accent-obsidian"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-steel mb-1">
                            <span>Rotation — {selectedLayer.rotationDeg}°</span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedLayer({
                                    rotationDeg: Math.max(-180, selectedLayer.rotationDeg - 15),
                                  })
                                }
                                className="px-1.5 py-0.5 border border-border-light"
                                title="Rotate Anticlockwise"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedLayer({
                                    rotationDeg: Math.min(180, selectedLayer.rotationDeg + 15),
                                  })
                                }
                                className="px-1.5 py-0.5 border border-border-light"
                                title="Rotate Clockwise"
                              >
                                <RotateCw className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSelectedLayer({ rotationDeg: 0 })}
                                className="px-1.5 py-0.5 border border-border-light"
                              >
                                0°
                              </button>
                            </div>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={selectedLayer.rotationDeg}
                            onChange={(e) =>
                              updateSelectedLayer({ rotationDeg: parseInt(e.target.value, 10) })
                            }
                            className="w-full accent-obsidian"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-light font-mono text-[10px]">
                          <button
                            type="button"
                            onClick={() => {
                              setReplaceTargetId(selectedLayer.id);
                              setActiveTab("collection");
                            }}
                            className="py-2 border border-obsidian bg-white text-obsidian font-bold uppercase hover:bg-off-white"
                          >
                            REPLACE DESIGN
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedLayer({
                                widthCm: selectedLayer.defaultWidthCm ?? 16,
                                heightCm: selectedLayer.defaultHeightCm ?? 16,
                                rotationDeg: 0,
                                flipX: false,
                                flipY: false,
                                crop: null,
                              })
                            }
                            className="py-2 border border-border-light bg-bone text-obsidian uppercase hover:border-obsidian"
                          >
                            RESET SIZE
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm("Reset all stickers and artwork on this garment?")) {
                                commitLayers(() => []);
                                setSelectedLayerId(null);
                              }
                            }}
                            className="py-2 border border-border-light bg-bone text-obsidian uppercase hover:border-obsidian"
                          >
                            RESET DESIGN
                          </button>
                          <button
                            type="button"
                            onClick={() => removeLayer(selectedLayer.id)}
                            className="py-2 border border-red-300 bg-red-50 text-red-700 uppercase hover:border-red-600"
                          >
                            REMOVE STICKER
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Checkout / Save / Put in Bag */}
            <div className="bg-white border border-border-light p-5 space-y-3">
              {hasAnyUpload && (
                <label className="flex items-start gap-2 p-2.5 border border-obsidian bg-bone text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rightsDeclared}
                    onChange={(e) => setRightsDeclared(e.target.checked)}
                    className="mt-0.5 accent-obsidian"
                  />
                  <span>
                    <strong>Commercial Rights:</strong> I own or hold print rights to my uploaded artwork.
                  </span>
                </label>
              )}

              <div className="flex justify-between items-baseline">
                <span className="font-mono text-xs text-ash">Estimated Total</span>
                <span className="font-mono text-xl font-bold text-obsidian">
                  {formatMoney(unitPriceMinor * quantity, business.currencySymbol, business.currencyCode)}
                </span>
              </div>

              {cartError && <div className="p-2.5 bg-red-50 border border-red-300 text-red-900 text-xs">{cartError}</div>}
              {savedNotice && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-400 text-emerald-900 text-xs font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                  {savedNotice}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                  <span className="text-ash">Closet Status:</span>
                  <div className="flex gap-1">
                    {(["DRAFT", "COMPLETED"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setDesignCategory(cat)}
                        className={`px-2 py-0.5 border ${
                          designCategory === cat
                            ? "border-obsidian bg-obsidian text-pearl font-bold"
                            : "border-border-light bg-bone text-ash"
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
                    className="py-2.5 border border-border-light bg-bone font-mono text-[11px] uppercase tracking-wider hover:border-obsidian"
                  >
                    SAVE TO CLOSET
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSnapshotVersion}
                    className="py-2.5 border border-border-light bg-bone font-mono text-[11px] uppercase tracking-wider hover:border-obsidian inline-flex items-center justify-center gap-1"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" /> SAVE VERSION
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSharePreview}
                    className="py-2.5 border border-border-light bg-white font-mono text-[10px] uppercase tracking-wider hover:border-obsidian inline-flex items-center justify-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5" /> SHARE LINK
                  </button>
                  <button
                    type="button"
                    onClick={handleReviewDesign}
                    className="py-2.5 border border-obsidian bg-white font-mono text-[10px] uppercase tracking-wider hover:bg-off-white"
                  >
                    REVIEW DESIGN
                  </button>
                </div>
                {editingCartItemId ? (
                  <button
                    type="button"
                    disabled={addingToCart}
                    onClick={handleUpdateCartItem}
                    className="w-full py-4 bg-obsidian text-pearl font-mono text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:bg-charcoal disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4 text-acid-lime" />
                    {addingToCart ? "Updating Bag…" : "UPDATE ITEM IN BAG"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={addingToCart || isAnimating || !selectedVariant?.inStock}
                    onClick={handlePutInBag}
                    className="w-full py-4 bg-obsidian text-pearl font-mono text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:bg-charcoal disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4 text-acid-lime" />
                    {addingToCart ? "Folding into Bag…" : "PUT IT IN THE BAG"}
                  </button>
                )}
                {!customerSession && (
                  <p className="text-[11px] text-ash text-center">
                    Guest session active —{" "}
                    <Link href="/my-closet" className="underline text-obsidian font-semibold">
                      sign in inside My Closet
                    </Link>{" "}
                    to keep saved designs across devices.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Before / After Comparison Modal */}
      {showCompareModal && (
        <div
          className="fixed inset-0 z-50 bg-obsidian/55 flex items-center justify-center p-4"
          onClick={() => setShowCompareModal(false)}
        >
          <div
            className="bg-pearl border border-obsidian max-w-4xl w-full p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-light pb-3">
              <h2 className="font-display text-2xl font-bold text-obsidian">
                Before &amp; After Studio Comparison
              </h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="px-3 py-1 border border-obsidian font-mono text-xs uppercase"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="border border-border-light bg-white p-4">
                <div className="font-mono text-xs uppercase text-steel mb-2">
                  Before — Original {colorCode === "black" ? "Pure Black" : "Pure White"} Tee
                </div>
                <div className="h-72 bg-pearl-studio">
                  <RealisticTeeStudio
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    activeSide={activeSide}
                    visualMode="realistic"
                  />
                </div>
              </div>
              <div className="border border-obsidian bg-white p-4">
                <div className="font-mono text-xs uppercase text-obsidian font-bold mb-2">
                  After — Your Customized VYBEX Design ({activeSide})
                </div>
                <div className="h-72 bg-pearl-studio">
                  <RealisticTeeStudio
                    isDark={isDarkGarment}
                    fitCode={fitCode}
                    activeSide={activeSide}
                    visualMode="realistic"
                    frontConfig={customConfig.front}
                    backConfig={customConfig.back}
                    leftSleeveConfig={customConfig.leftSleeve}
                    rightSleeveConfig={customConfig.rightSleeve}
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
