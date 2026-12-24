"use client";

import dynamic from "next/dynamic";

export interface CustomizerLoaderProps {
  initialProductSlug?: string;
  initialColorCode?: string;
  initialFitCode?: string;
  initialSizeCode?: string;
}

export function CustomizerStudioSkeleton() {
  return (
    <div
      className="vx-bg-workbench min-h-screen"
      role="status"
      aria-label="Loading 3D Design Studio"
    >
      <div className="border-b border-border-light bg-white/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-stone-200 animate-pulse" />
            <div className="h-7 w-64 rounded bg-stone-200 animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 rounded-full bg-stone-200 animate-pulse" />
            <div className="h-9 w-28 rounded-full bg-stone-200 animate-pulse" />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <div className="h-[520px] rounded-2xl border border-[#E4E4C7] vx-stage-black flex flex-col items-center justify-center gap-3 shadow-pearl">
              <div className="h-9 w-9 rounded-full border-2 border-obsidian border-t-transparent animate-spin" />
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-steel">
                Initializing 3D Studio Engine…
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-border-light rounded-2xl p-5 space-y-3 shadow-editorial">
              <div className="h-4 w-32 rounded bg-stone-200 animate-pulse" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-10 rounded-lg bg-stone-100 animate-pulse" />
                <div className="h-10 rounded-lg bg-stone-100 animate-pulse" />
              </div>
              <div className="h-24 rounded-lg bg-stone-100 animate-pulse" />
              <div className="h-11 rounded-full bg-stone-200 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const LazyCustomizerCanvas = dynamic(
  () => import("@/components/CustomizerCanvas"),
  {
    ssr: false,
    loading: () => <CustomizerStudioSkeleton />,
  }
);

export function CustomizerClientLoader(props: CustomizerLoaderProps) {
  return <LazyCustomizerCanvas {...props} />;
}
