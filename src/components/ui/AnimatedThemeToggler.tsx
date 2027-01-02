"use client";

import React from "react";
import { useReducedMotion } from "motion/react";
import { useVybexTheme } from "@/components/ThemeProvider";
import { HangingLampThemeToggle } from "@/components/ui/HangingLampThemeToggle";

interface AnimatedThemeTogglerProps {
  className?: string;
  showLabel?: boolean;
}

/**
 * Compatibility wrapper mounting the flagship Hanging Lamp & Pull-Cord theme toggle
 * (supports Light, Dark, and System modes while honoring reduced motion preferences).
 */
export function AnimatedThemeToggler({
  className = "",
  showLabel = false,
}: AnimatedThemeTogglerProps) {
  const { theme } = useVybexTheme();
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === "dark";

  return (
    <span
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      aria-label={isDark ? "Current theme: Dark" : "Current theme: Light"}
      aria-pressed={isDark}
      className="inline-flex items-center"
    >
      <HangingLampThemeToggle compact showLabel={showLabel} className={className} />
    </span>
  );
}
