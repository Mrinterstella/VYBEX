"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useVybexTheme, type VybexThemeMode } from "@/components/ThemeProvider";

interface HangingLampThemeToggleProps {
  className?: string;
  compact?: boolean;
  showLabel?: boolean;
}

const MODE_OPTIONS: Array<{
  id: VybexThemeMode;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "light", label: "Light", sublabel: "Editorial Atelier", icon: Sun },
  { id: "dark", label: "Dark", sublabel: "Cinematic Atelier", icon: Moon },
  { id: "system", label: "System", sublabel: "Match device", icon: Monitor },
];

/**
 * Tactile Hanging Lamp & Pull-Cord Theme Switcher.
 * - Pulling/clicking the lamp cord cycles: Light -> Dark -> System -> Light.
 * - The companion chevron opens a compact selector for jumping straight to any mode.
 * - Persists across navigation & refresh via ThemeProvider (`vybex_theme_mode`).
 * - Respects prefers-reduced-motion and supports full keyboard navigation.
 */
export function HangingLampThemeToggle({
  className = "",
  compact = false,
  showLabel = false,
}: HangingLampThemeToggleProps) {
  const { theme, themeMode, setThemeMode, cycleThemeMode } = useVybexTheme();
  const prefersReducedMotion = useReducedMotion();
  const [pullCount, setPullCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const glowId = useId().replace(/:/g, "");

  const isDark = theme === "dark";
  const isLightLit = themeMode === "light" || (themeMode === "system" && !isDark);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const handlePull = useCallback(() => {
    setPullCount((c) => c + 1);
    cycleThemeMode();
  }, [cycleThemeMode]);

  const nextLabel =
    themeMode === "light"
      ? "Dark (Cinematic Atelier)"
      : themeMode === "dark"
        ? "System (Match device)"
        : "Light (Editorial Atelier)";

  const modeTitle =
    themeMode === "system"
      ? `System (${isDark ? "Dark" : "Light"})`
      : themeMode === "dark"
        ? "Dark"
        : "Light";

  return (
    <div
      ref={rootRef}
      className={`relative inline-flex items-center shrink-0 ${className}`}
    >
      <div
        className={`inline-flex items-center border border-vx-input-border bg-vx-surface-elevated transition-colors ${
          isDark ? "rounded-md" : "rounded-none"
        }`}
      >
        {/* Pull-Cord Hanging Lamp Button */}
        <button
          type="button"
          data-no-star-border="true"
          onClick={handlePull}
          aria-label={`Pull lamp cord to switch theme. Current: ${modeTitle}. Next: ${nextLabel}`}
          aria-pressed={isDark}
          title={`Theme: ${modeTitle} — pull cord for ${nextLabel}`}
          className={`no-pill group relative inline-flex items-center gap-1.5 ${
            compact ? "h-9 px-2" : "h-9 px-2.5"
          } text-vx-heading hover:bg-vx-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-vx-accent transition-colors`}
        >
          <motion.svg
            key={pullCount}
            viewBox="0 0 36 32"
            className="w-8 h-7 shrink-0 overflow-visible"
            aria-hidden="true"
            initial={false}
            animate={
              prefersReducedMotion
                ? undefined
                : pullCount > 0
                  ? { rotate: [0, -7, 5, -2.5, 0] }
                  : undefined
            }
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "15px 1px" }}
          >
            <defs>
              <radialGradient id={`vxLampGlow-${glowId}`} cx="50%" cy="30%" r="70%">
                <stop
                  offset="0%"
                  stopColor={themeMode === "system" ? "#D4B475" : "#FFF3C4"}
                  stopOpacity={isLightLit ? "0.72" : "0.18"}
                />
                <stop
                  offset="100%"
                  stopColor={themeMode === "system" ? "#D4B475" : "#F5D08A"}
                  stopOpacity="0"
                />
              </radialGradient>
            </defs>

            {/* Warm downward light cone when illuminated */}
            {(isLightLit || themeMode === "system") && (
              <path
                d="M7 15 L23 15 L29 31 L1 31 Z"
                fill={`url(#vxLampGlow-${glowId})`}
              />
            )}

            {/* Ceiling wire */}
            <line
              x1="15"
              y1="0"
              x2="15"
              y2="6"
              stroke={isDark ? "#9D98AA" : "#645C53"}
              strokeWidth="1.4"
            />

            {/* Lamp finial cap */}
            <rect
              x="12"
              y="5.5"
              width="6"
              height="3"
              rx="1"
              fill={isDark ? "#D4B475" : "#8C4A32"}
            />

            {/* Sculpted pendant dome shade */}
            <path
              d="M6.5 15 C7 9.5, 10.5 7.5, 15 7.5 C19.5 7.5, 23 9.5, 23.5 15 Z"
              fill={isDark ? "#1E1E28" : "#1F1B18"}
              stroke={
                themeMode === "system"
                  ? "#D4B475"
                  : isDark
                    ? "#D4B475"
                    : "#8C4A32"
              }
              strokeWidth="1.1"
            />

            {/* Bulb visible beneath shade */}
            <circle
              cx="15"
              cy="15.8"
              r="3.2"
              fill={
                themeMode === "system"
                  ? isDark
                    ? "#D4B475"
                    : "#FFF4D2"
                  : isLightLit
                    ? "#FFF6D6"
                    : "#2C2C3A"
              }
              stroke={isDark ? "#D4B475" : "#A89E8E"}
              strokeWidth="0.9"
            />

            {/* Animated braided pull-cord + finial bead */}
            <motion.g
              initial={false}
              animate={
                prefersReducedMotion
                  ? undefined
                  : pullCount > 0
                    ? { y: [0, 5.5, -1.2, 0.5, 0] }
                    : undefined
              }
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <line
                x1="27.5"
                y1="0"
                x2="27.5"
                y2="20"
                stroke={isDark ? "#D4B475" : "#8C4A32"}
                strokeWidth="1.3"
                strokeDasharray="1.8 1.2"
              />
              <circle
                cx="27.5"
                cy="22"
                r="2.4"
                fill={
                  themeMode === "system"
                    ? "#D4B475"
                    : isDark
                      ? "#EFE3C8"
                      : "#1F1B18"
                }
                stroke={isDark ? "#D4B475" : "#8C4A32"}
                strokeWidth="1"
              />
            </motion.g>
          </motion.svg>

          {(showLabel || !compact) && (
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-wider text-vx-muted group-hover:text-vx-heading">
              {modeTitle}
            </span>
          )}
        </button>

        {/* Direct Mode Selector Trigger (Light / Dark / System) */}
        <button
          ref={menuBtnRef}
          type="button"
          data-no-star-border="true"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Choose theme mode"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="no-pill h-9 w-6 inline-flex items-center justify-center border-l border-vx-divider text-vx-muted hover:text-vx-heading hover:bg-vx-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-vx-accent transition-colors"
        >
          <ChevronDown
            className={`w-3 h-3 transition-transform duration-150 ${
              menuOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Mode Selection Popover */}
      {menuOpen && (
        <div
          role="menu"
          aria-label="Theme mode options"
          className={`absolute right-0 top-[calc(100%+6px)] z-50 w-48 border border-vx-divider bg-vx-surface-elevated p-1.5 text-vx-text shadow-lg ${
            isDark ? "rounded-lg" : "rounded-none"
          }`}
        >
          <div className="px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.18em] text-vx-muted border-b border-vx-divider mb-1">
            Studio Lighting
          </div>
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                data-no-star-border="true"
                aria-checked={selected}
                onClick={() => {
                  setPullCount((c) => c + 1);
                  setThemeMode(opt.id);
                  setMenuOpen(false);
                }}
                className={`no-pill w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors ${
                  isDark ? "rounded-md" : "rounded-none"
                } ${
                  selected
                    ? "bg-vx-accent text-vx-accent-ink"
                    : "hover:bg-vx-surface text-vx-text"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider leading-tight">
                    {opt.label}
                  </span>
                  <span
                    className={`block text-[10px] leading-tight mt-0.5 ${
                      selected ? "opacity-80" : "text-vx-muted"
                    }`}
                  >
                    {opt.sublabel}
                  </span>
                </span>
                {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
