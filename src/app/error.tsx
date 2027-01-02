"use client";

import { useEffect } from "react";
import Link from "next/link";
import FuzzyText from "@/components/ui/FuzzyText";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("VYBEX application boundary error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] vx-bg-gallery flex items-center justify-center px-4 text-vx-ink">
      <div className="max-w-md w-full border border-vx-border-strong bg-vx-surface rounded-[var(--vx-radius)] p-8 text-center space-y-5 shadow-editorial">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-red-600 dark:text-red-400">
          Temporary Service Interruption
        </div>
        <div className="flex justify-center">
          <FuzzyText
            fontSize="clamp(2rem, 7vw, 3rem)"
            color="#8C4A32"
            baseIntensity={0.2}
            hoverIntensity={0.45}
            enableHover={false}
            intro
          >
            SERVICE PAUSED
          </FuzzyText>
        </div>
        <p className="text-sm text-vx-muted">
          The server may be busy or temporarily unavailable. Retry the request in a moment.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-3 bg-vx-accent text-vx-accent-ink font-mono text-xs font-bold uppercase tracking-wider rounded-[var(--vx-radius)] hover:opacity-90 transition-opacity"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-3 border border-vx-border-strong font-mono text-xs uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius)] hover:bg-vx-surface-2 transition-colors"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
