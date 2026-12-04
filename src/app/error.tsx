"use client";

import { useEffect } from "react";
import Link from "next/link";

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
          Unexpected Error
        </div>
        <h1 className="font-display text-3xl font-bold text-obsidian">
          Something went wrong
        </h1>
        <p className="text-sm text-ash">
          An error interrupted this request. You can retry or return to the storefront.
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
