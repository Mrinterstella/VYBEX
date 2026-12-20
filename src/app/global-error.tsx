"use client";

import { useEffect } from "react";
import FuzzyText from "@/components/ui/FuzzyText";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("VYBEX root layout error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#0B0C10] px-4 text-[#F4F4F5]">
        <main className="w-full max-w-lg space-y-6 rounded-3xl border border-[#383A45] bg-[#17181F] p-8 text-center shadow-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D0C8BC]">
            Temporary Service Interruption
          </p>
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
          <p className="text-sm text-[#B9BAC3]">
            The studio could not load this page. Retry once the service is available.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-[#B04CA9] px-6 py-3 font-mono text-xs uppercase tracking-wider text-white"
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
