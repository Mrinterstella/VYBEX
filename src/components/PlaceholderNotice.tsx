import React from "react";
import { Info } from "lucide-react";

export function PlaceholderNotice({
  title = "Configurable Placeholder Specification",
  description,
  compact = false,
}: {
  title?: string;
  description: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`border border-obsidian/20 bg-white flex items-start gap-2.5 ${
        compact ? "p-2.5 text-xs" : "p-4 text-sm"
      }`}
    >
      <Info className="w-4 h-4 text-obsidian shrink-0 mt-0.5" />
      <div>
        <span className="font-mono text-[11px] uppercase tracking-wider bg-acid-lime px-1.5 py-0.5 text-obsidian font-semibold mr-2">
          Placeholder
        </span>
        <span className="font-semibold text-obsidian">{title}: </span>
        <span className="text-ash">{description}</span>
      </div>
    </div>
  );
}
