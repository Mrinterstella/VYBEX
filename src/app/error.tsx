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
    <div className="min-h-[70vh] bg-off-white flex items-center justify-center px-4">
      <div className="max-w-md w-full border border-obsidian bg-white p-8 text-center space-y-5">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-red-700">
          Temporary Service Interruption
        </div>
        <div className="flex justify-center">
          <FuzzyText
            fontSize="clamp(2rem, 7vw, 3rem)"
            color="#B04CA9"
            baseIntensity={0.2}
            hoverIntensity={0.45}
            enableHover={false}
            intro
          >
            SERVICE PAUSED
          </FuzzyText>
        </div>
        <p className="text-sm text-ash">
          The server may be busy or temporarily unavailable. Retry the request in a moment.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-3 bg-obsidian text-acid-lime font-mono text-xs uppercase tracking-wider hover:bg-charcoal"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-3 border border-obsidian font-mono text-xs uppercase tracking-wider text-obsidian hover:bg-off-white"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
