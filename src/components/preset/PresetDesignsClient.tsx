"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Heart,
  Layers,
  Mail,
  MessageCircle,
  Share2,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import ClickSpark from "@/components/ui/ClickSpark";
import type { ClickSparkHandle } from "@/components/ui/ClickSpark";
import StarBorder from "@/components/ui/StarBorder";
import {
  getLikedPresets,
  getSavedPresets,
  subscribeClosetStore,
  toggleLikedPreset,
  toggleSavedPreset,
} from "@/lib/closetStore";

export interface PresetDesignItem {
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
  teeColor?: "black" | "white";
}

interface ToastState {
  message: string;
  showViewLink?: boolean;
}

function SharePopover({
  shareUrl,
  title,
  anchorRect,
  onClose,
  onCopied,
}: {
  shareUrl: string;
  title: string;
  anchorRect: DOMRect | null;
  onClose: () => void;
  onCopied: () => void;
}) {
  const popRef = useRef<HTMLDivElement | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (copyFailed) {
      fallbackInputRef.current?.focus();
      fallbackInputRef.current?.select();
    }
  }, [copyFailed]);

  const posStyle = useMemo<React.CSSProperties>(() => {
    if (!anchorRect || typeof window === "undefined") {
      return { bottom: "56px", right: "12px" };
    }
    const popW = 248;
    const popH = copyFailed ? 236 : 196;
    const pad = 12;
    let left = anchorRect.right - popW;
    if (left < pad) left = Math.max(pad, Math.min(window.innerWidth - popW - pad, anchorRect.left));
    if (left + popW > window.innerWidth - pad) left = window.innerWidth - popW - pad;
    let top = anchorRect.bottom + 8;
    if (top + popH > window.innerHeight - pad) {
      top = Math.max(pad, anchorRect.top - popH - 8);
    }
    return { position: "fixed", top: `${top}px`, left: `${left}px`, width: `${popW}px`, zIndex: 70 };
  }, [anchorRect, copyFailed]);

  const shareText = `Check out "${title}" on VYBEX`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const encodedBody = encodeURIComponent(`${shareText}\n${shareUrl}`);

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopyFailed(false);
        onCopied();
        onClose();
        return;
      }
      throw new Error("Clipboard unavailable");
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div
      ref={popRef}
      role="dialog"
      aria-label={`Share ${title}`}
      style={posStyle}
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-vx-divider bg-vx-surface p-2.5 text-vx-text shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] space-y-1"
    >
      <div className="px-2 pb-1.5 mb-1 border-b border-vx-divider font-mono text-[10px] uppercase tracking-[0.16em] text-vx-muted">
        Share Design
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className="no-pill w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-vx-text hover:bg-vx-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
      >
        <Copy className="w-3.5 h-3.5 text-vx-accent" />
        <span>Copy link</span>
      </button>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-vx-text hover:bg-vx-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
      >
        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
        <span>WhatsApp</span>
      </a>

      <a
        href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-vx-text hover:bg-vx-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
      >
        <Share2 className="w-3.5 h-3.5 text-sky-600" />
        <span>X</span>
      </a>

      <a
        href={`mailto:?subject=${encodedText}&body=${encodedBody}`}
        onClick={onClose}
        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-vx-text hover:bg-vx-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
      >
        <Mail className="w-3.5 h-3.5 text-vx-muted" />
        <span>Email</span>
      </a>

      {copyFailed && (
        <div className="pt-2 px-1 space-y-1">
          <p className="font-mono text-[10px] text-amber-600">
            Copy unavailable — press Ctrl/Cmd+C:
          </p>
          <input
            ref={fallbackInputRef}
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Shareable design link"
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-vx-input-border bg-vx-surface-elevated px-2 py-1.5 font-mono text-[10px] text-vx-text outline-none focus:ring-2 focus:ring-vx-accent"
          />
        </div>
      )}
    </div>
  );
}

export function PresetDesignsClient({
  designs,
  featuredProductSlug,
  initialDesignParam = null,
}: {
  designs: PresetDesignItem[];
  featuredProductSlug: string;
  initialDesignParam?: string | null;
}) {
  const sparkRef = useRef<ClickSparkHandle | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const PAGE_SIZE = 12;
  const [selectedFit, setSelectedFit] = useState<"regular" | "oversized">("oversized");
  const [activeColorTab, setActiveColorTab] = useState<"all" | "black" | "white">("all");
  const [flippedIds, setFlippedIds] = useState<Set<string>>(new Set());
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [openShare, setOpenShare] = useState<{
    design: PresetDesignItem;
    rect: DOMRect;
  } | null>(null);

  const syncStore = useCallback(() => {
    setSavedIds(new Set(getSavedPresets().map((p) => p.presetId)));
    setLikedIds(new Set(getLikedPresets().map((p) => p.presetId)));
  }, []);

  useEffect(() => {
    syncStore();
    return subscribeClosetStore(syncStore);
  }, [syncStore]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Scroll & glow when arriving from a shared link (?design=<id>)
  useEffect(() => {
    if (!initialDesignParam) return;
    const matchedIndex = designs.findIndex(
      (d) => d.id === initialDesignParam || d.slug === initialDesignParam
    );
    if (matchedIndex === -1) return;
    const matched = designs[matchedIndex];
    setActiveColorTab("all");
    setVisibleCount((prev) => Math.max(prev, Math.ceil((matchedIndex + 1) / PAGE_SIZE) * PAGE_SIZE));
    setHighlightedId(matched.id);
    const tScroll = setTimeout(() => {
      const el = cardRefs.current.get(matched.id);
      el?.scrollIntoView({ behavior: "auto", block: "center" });
    }, 60);
    const tClear = setTimeout(() => setHighlightedId(null), 3200);
    return () => {
      clearTimeout(tScroll);
      clearTimeout(tClear);
    };
  }, [designs, initialDesignParam]);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const { blackDesigns, whiteDesigns } = useMemo(
    () => ({
      blackDesigns: designs.filter((d) => (d.teeColor ?? "black") === "black"),
      whiteDesigns: designs.filter((d) => d.teeColor === "white"),
    }),
    [designs]
  );

  const visibleDesigns =
    activeColorTab === "black"
      ? blackDesigns
      : activeColorTab === "white"
        ? whiteDesigns
        : designs;

  const paginatedDesigns = visibleDesigns.slice(0, visibleCount);
  const remainingCount = Math.max(0, visibleDesigns.length - paginatedDesigns.length);

  const buildCustomizeHref = (design: PresetDesignItem) => {
    const color = design.teeColor === "white" ? "white" : "black";
    return `/customizer?product=${encodeURIComponent(featuredProductSlug)}&color=${color}&fit=${selectedFit}&design=${encodeURIComponent(design.slug)}`;
  };

  const handleSavePreset = (
    design: PresetDesignItem,
    btnEl: HTMLButtonElement | null
  ) => {
    const teeColor = design.teeColor === "white" ? "white" : "black";
    const res = toggleSavedPreset({
      presetId: design.id,
      slug: design.slug,
      title: design.title,
      category: design.category,
      description: design.description,
      thumbnail: design.filePath,
      teeColor,
      fit: selectedFit,
      front: [
        {
          id: `preset_${design.id}_front`,
          kind: "design",
          surface: "front",
          name: design.title,
          src: design.filePath,
          widthCm: design.defaultWidthCm || 18,
          heightCm: design.defaultHeightCm || 18,
          xPercent: 0.5,
          yPercent: 0.44,
          rotationDeg: 0,
        },
      ],
      back: design.backFilePath
        ? [
            {
              id: `preset_${design.id}_back`,
              kind: "design",
              surface: "back",
              name: `${design.title} (Back)`,
              src: design.backFilePath,
              widthCm: Math.min(26, design.defaultWidthCm || 22),
              heightCm: Math.min(34, Math.round((design.defaultWidthCm || 22) * 1.22 * 10) / 10),
              xPercent: 0.5,
              yPercent: 0.36,
              rotationDeg: 0,
            },
          ]
        : [],
    });

    if (res.saved) {
      if (btnEl && sparkRef.current) {
        const sparkRoot = btnEl.closest("[data-click-spark-root='true']") as HTMLElement | null;
        const btnRect = btnEl.getBoundingClientRect();
        if (sparkRoot) {
          const rootRect = sparkRoot.getBoundingClientRect();
          const cx = btnRect.left + btnRect.width / 2 - rootRect.left;
          const cy = btnRect.top + btnRect.height / 2 - rootRect.top;
          sparkRef.current.spark(cx, cy);
        } else {
          sparkRef.current.spark();
        }
      }
      showToast({ message: "Saved to My Closet", showViewLink: true });
    } else {
      showToast({ message: "Removed from My Closet" });
    }
  };

  const handleLikePreset = (design: PresetDesignItem) => {
    const teeColor = design.teeColor === "white" ? "white" : "black";
    const res = toggleLikedPreset({
      presetId: design.id,
      slug: design.slug,
      title: design.title,
      category: design.category,
      thumbnail: design.filePath,
      teeColor,
      fit: selectedFit,
    });
    showToast({
      message: res.liked ? "Added to Liked items" : "Removed from Liked items",
    });
  };

  const handleShareClick = async (
    design: PresetDesignItem,
    btnEl: HTMLButtonElement
  ) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const shareUrl = `${origin}/preset-designs?design=${encodeURIComponent(design.id)}`;

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: design.title,
          text: `Check out "${design.title}" on VYBEX`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    const rect = btnEl.getBoundingClientRect();
    setOpenShare((prev) =>
      prev?.design.id === design.id ? null : { design, rect }
    );
  };

  return (
    <ClickSpark
      ref={sparkRef}
      style={{ height: "auto", minHeight: "100%" }}
      sparkColor={["#D4B475", "#8C4A32", "#EFE3C8"]}
      shape="star"
      sparkCount={10}
      sparkRadius={34}
      sparkSize={14}
      sparkWidth={2}
      duration={550}
      easing="ease-out"
      glow={0.4}
      randomness={0.3}
      layer="front"
    >
      <div
        data-click-spark-root="true"
        className="min-h-screen vx-bg-lookbook text-vx-text py-10 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-vx-divider pb-6">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-vx-muted mb-2">
                <Layers className="w-3.5 h-3.5" />
                VYBEX Studio Collections · {designs.length} Ready-Made Tees
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-vx-heading">
                Preset Designs
              </h1>
              <p className="text-sm text-vx-muted max-w-2xl mt-2">
                Browse 50 streetwear T-shirts across BLACK and WHITE editions. Heart your favourites, save to your wardrobe, share, or open straight in Custom.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              {(["regular", "oversized"] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  onClick={() => setSelectedFit(fit)}
                  className={`no-pill px-4 py-2 rounded-lg border uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent ${
                    selectedFit === fit
                      ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                      : "bg-vx-surface text-vx-text border-vx-divider hover:border-vx-accent"
                  }`}
                >
                  {fit} Fit
                </button>
              ))}
              {designs[0] && (
                <StarBorder
                  as={Link}
                  href={`/customizer?product=${encodeURIComponent(featuredProductSlug)}&fit=${selectedFit}`}
                  theme="dark"
                  color="#FF9FFC"
                  trailColor="#FF9FFC"
                  duration={4}
                  thickness={1.5}
                  radius={12}
                  trailLength={0.3}
                  stars={1}
                  glow={0.6}
                  sparkle
                  hover="lap"
                  clickPulse
                  className="!px-4 !min-h-[38px] font-mono text-xs uppercase tracking-wider"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-current" />
                  <span>Open Custom</span>
                </StarBorder>
              )}
            </div>
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2 font-mono text-xs uppercase">
              {(
                [
                  ["all", `All Tees (${designs.length})`],
                  ["black", `Black Tees (${blackDesigns.length})`],
                  ["white", `White Tees (${whiteDesigns.length})`],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveColorTab(tab);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`no-pill px-4 py-2 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent ${
                    activeColorTab === tab
                      ? "bg-vx-accent text-vx-accent-ink border-vx-accent font-bold"
                      : "bg-vx-surface text-vx-text border-vx-divider hover:border-vx-accent"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <Link
              href="/admin/designs"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-vx-muted hover:text-vx-heading underline"
            >
              <Upload className="w-3.5 h-3.5" /> Manage Artwork in Admin
            </Link>
          </div>

          {/* Full-Width 3-Per-Row Paginated Grid of 50 T-Shirts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedDesigns.map((d, idx) => {
              const isWhiteTee = d.teeColor === "white";
              const isSaved = savedIds.has(d.id);
              const isLiked = likedIds.has(d.id);
              const isHighlighted = highlightedId === d.id;

              return (
                <div
                  key={d.id}
                  ref={(node) => {
                    if (node) cardRefs.current.set(d.id, node);
                    else cardRefs.current.delete(d.id);
                  }}
                  className={`rounded-2xl border p-4 bg-vx-surface transition-all duration-150 flex flex-col justify-between gap-3 shadow-editorial ${
                    isHighlighted
                      ? "border-vx-accent ring-2 ring-vx-accent/50 shadow-[0_0_24px_rgba(212,180,117,0.28)]"
                      : "border-vx-divider hover:border-vx-accent/60 hover:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.22)]"
                  }`}
                >
                  <div>
                    {/* Contrasting tee stage: soft ivory #FFFFED for black tee, preserved navy #0F1E3D for white tee */}
                    <div
                      className={`relative aspect-[4/4.2] rounded-xl border p-5 flex items-center justify-center mb-3 overflow-hidden ${
                        isWhiteTee
                          ? "vx-stage-white border-[#1E3A6D]"
                          : "vx-stage-black border-[#E4E4C7]"
                      }`}
                    >
                      <span
                        className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase tracking-wider border ${
                          isWhiteTee
                            ? "bg-[#1A315E] text-[#E2E8F0] border-[#314E87]"
                            : "bg-[#F2F2D8] text-[#1F1A14] border-[#D8D8B4]"
                        }`}
                      >
                        #{String(idx + 1).padStart(2, "0")} · {isWhiteTee ? "WHITE" : "BLACK"}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLikePreset(d);
                        }}
                        aria-label={isLiked ? `Remove heart from ${d.title}` : `Heart ${d.title}`}
                        aria-pressed={isLiked}
                        title={isLiked ? "Remove heart" : "Heart"}
                        className="no-pill absolute top-2.5 right-2.5 w-9 h-9 rounded-full border border-black/15 bg-white/95 flex items-center justify-center text-[#111318] hover:border-rose-500 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] transition-transform duration-150"
                      >
                        <Heart
                          className={`w-4 h-4 ${isLiked ? "fill-rose-500 text-rose-500" : ""}`}
                        />
                      </button>

                      {/* T-Shirt Silhouette with Graphic on Chest / Back */}
                      <div className="relative w-[82%] max-w-[240px] aspect-[220/240] flex items-center justify-center">
                        <svg viewBox="0 0 220 240" className="w-full h-full drop-shadow-[0_14px_20px_rgba(0,0,0,0.28)]">
                          <path
                            d="M72 20 C84 35, 136 35, 148 20 L196 42 L212 96 L176 106 L168 82 L168 220 L52 220 L52 82 L44 106 L8 96 L24 42 Z"
                            fill={isWhiteTee ? "#F4F4F0" : "#151519"}
                            stroke={isWhiteTee ? "#CBD5E1" : "#34343f"}
                            strokeWidth="2.5"
                          />
                          <path
                            d={
                              flippedIds.has(d.id)
                                ? "M84 22 Q110 28 136 22"
                                : "M84 22 Q110 42 136 22"
                            }
                            fill="none"
                            stroke={isWhiteTee ? "#CBD5E1" : "#2d2d37"}
                            strokeWidth="3"
                          />
                        </svg>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            flippedIds.has(d.id) && d.backFilePath
                              ? d.backFilePath
                              : d.filePath
                          }
                          alt={
                            flippedIds.has(d.id) && d.backFilePath
                              ? `${d.title} back artwork`
                              : d.title
                          }
                          loading="lazy"
                          decoding="async"
                          className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 object-contain pointer-events-none ${
                            flippedIds.has(d.id) && d.backFilePath
                              ? "top-[46%] w-[44%] h-[48%]"
                              : "top-[42%] w-[39%] h-[39%]"
                          }`}
                        />
                      </div>

                      {d.backFilePath && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFlippedIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(d.id)) next.delete(d.id);
                              else next.add(d.id);
                              return next;
                            });
                          }}
                          aria-label={
                            flippedIds.has(d.id)
                              ? `Show front of ${d.title}`
                              : `Show back of ${d.title}`
                          }
                          className={`no-pill absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full font-mono text-[9.5px] font-bold uppercase tracking-wider border transition-colors ${
                            flippedIds.has(d.id)
                              ? "bg-[#181512] text-[#D4B475] border-[#181512]"
                              : isWhiteTee
                                ? "bg-[#1A315E] text-[#E2E8F0] border-[#314E87] hover:bg-[#111318]"
                                : "bg-[#F2F2D8] text-[#1F1A14] border-[#D8D8B4] hover:bg-[#181512] hover:text-white"
                          }`}
                        >
                          {flippedIds.has(d.id) ? "Back · Flip" : "Front · Flip"}
                        </button>
                      )}
                    </div>

                    <div className="font-mono text-[10px] uppercase tracking-wide text-vx-muted">
                      {d.category} · {d.defaultWidthCm}×{d.defaultHeightCm} cm
                    </div>
                    <h3 className="font-display font-bold text-lg text-vx-heading mt-0.5 truncate">
                      {d.title}
                    </h3>
                  </div>

                  {/* Single non-wrapping row: [Main StarBorder] [Save] [Share] */}
                  <div
                    className="flex items-center gap-2 flex-nowrap pt-2 border-t border-vx-divider"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <StarBorder
                      as={Link}
                      href={buildCustomizeHref(d)}
                      theme="dark"
                      color="#FF9FFC"
                      trailColor="#FF9FFC"
                      duration={4}
                      thickness={1.5}
                      radius={12}
                      trailLength={0.3}
                      stars={1}
                      glow={0.6}
                      sparkle
                      hover="reveal"
                      clickPulse
                      className="flex-1 min-w-0 !px-3 !min-h-[44px] sm:!min-h-[40px] font-mono text-[11px] uppercase tracking-wider"
                    >
                      <span className="truncate">Customize</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </StarBorder>

                    {/* Plain round SAVE button */}
                    <button
                      type="button"
                      onClick={(e) => handleSavePreset(d, e.currentTarget)}
                      aria-label={isSaved ? "Saved. Click to remove" : "Save to My Closet"}
                      aria-pressed={isSaved}
                      title={isSaved ? "Saved. Click to remove" : "Save to My Closet"}
                      className={`no-pill w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border flex items-center justify-center transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent ${
                        isSaved
                          ? "border-vx-accent bg-vx-accent text-vx-accent-ink"
                          : "border-vx-divider bg-vx-surface-elevated text-vx-text hover:border-vx-accent"
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
                    </button>

                    {/* Plain round SHARE button */}
                    <button
                      type="button"
                      onClick={(e) => void handleShareClick(d, e.currentTarget)}
                      aria-label={`Share ${d.title}`}
                      title="Share"
                      className="no-pill w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border border-vx-divider bg-vx-surface-elevated text-vx-text flex items-center justify-center hover:border-vx-accent hover:scale-110 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {remainingCount > 0 && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-vx-muted">
                Showing {paginatedDesigns.length} of {visibleDesigns.length} designs
              </p>
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-3 border border-vx-input-border bg-vx-surface text-vx-heading font-mono text-xs uppercase tracking-wider font-bold hover:bg-vx-accent hover:text-vx-accent-ink transition-colors"
              >
                Load More Designs ({remainingCount} remaining)
              </button>
            </div>
          )}
        </div>

        {/* Share fallback popover */}
        {openShare && typeof window !== "undefined" && (
          <SharePopover
            shareUrl={`${window.location.origin}/preset-designs?design=${encodeURIComponent(
              openShare.design.id
            )}`}
            title={openShare.design.title}
            anchorRect={openShare.rect}
            onClose={() => setOpenShare(null)}
            onCopied={() => showToast({ message: "Link copied" })}
          />
        )}

        {/* Toast notification */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-3 rounded-full border border-vx-divider bg-vx-surface px-4 py-2.5 text-xs font-mono text-vx-text shadow-[0_18px_50px_-10px_rgba(0,0,0,0.45)]"
          >
            <Check className="w-3.5 h-3.5 text-vx-accent shrink-0" />
            <span>{toast.message}</span>
            {toast.showViewLink && (
              <Link
                href="/my-closet?tab=saved"
                className="font-bold text-vx-accent underline underline-offset-2 hover:opacity-80"
              >
                View
              </Link>
            )}
          </div>
        )}
      </div>
    </ClickSpark>
  );
}
