"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { useVybexTheme } from "@/components/ThemeProvider";

interface AnimatedThemeTogglerProps {
  className?: string;
  showLabel?: boolean;
}

/**
 * Accessible animated light/dark theme toggle synced to Vybex ThemeProvider
 * (persists in localStorage under `vybex_theme`).
 * Light = Premium Editorial Atelier · Dark = Cinematic Digital Atelier.
 */
export function AnimatedThemeToggler({
  className = "",
  showLabel = false,
}: AnimatedThemeTogglerProps) {
  const { theme, toggleTheme } = useVybexTheme();
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === "dark";

  const ariaLabel = isDark
    ? "Switch to Editorial Atelier light theme"
    : "Switch to Cinematic Digital Atelier dark theme";

  const transition = prefersReducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 360, damping: 24, mass: 0.7 };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      aria-pressed={isDark}
      title={isDark ? "Editorial Atelier (Light)" : "Cinematic Digital Atelier (Dark)"}
      className={`inline-flex items-center justify-center gap-2 px-2.5 py-2 border border-vx-input-border bg-vx-surface-elevated text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent transition-colors ${
        isDark ? "rounded-md" : "rounded-none"
      } ${className}`}
    >
      <span className="relative w-4 h-4 inline-flex items-center justify-center overflow-hidden">
        <motion.span
          key={isDark ? "moon" : "sun"}
          initial={
            prefersReducedMotion
              ? { opacity: 1, rotate: 0, scale: 1 }
              : { opacity: 0, rotate: isDark ? -90 : 90, scale: 0.55 }
          }
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          transition={transition}
          className="inline-flex items-center justify-center"
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </motion.span>
      </span>
      {showLabel && (
        <span className="font-mono text-[10px] uppercase tracking-wider">
          {isDark ? "Cinematic" : "Editorial"}
        </span>
      )}
    </button>
  );
}
