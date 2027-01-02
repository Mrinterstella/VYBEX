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
      className={`border border-vx-border-strong bg-vx-surface-2 rounded-[var(--vx-radius)] flex items-start gap-2.5 ${
        compact ? "p-2.5 text-xs" : "p-4 text-sm"
      }`}
    >
      <Info className="w-4 h-4 text-vx-accent shrink-0 mt-0.5" />
      <div>
        <span className="font-mono text-[10px] uppercase tracking-wider bg-vx-accent px-1.5 py-0.5 text-vx-accent-ink font-bold mr-2">
          Placeholder
        </span>
        <span className="font-semibold text-vx-heading">{title}: </span>
        <span className="text-vx-muted">{description}</span>
      </div>
    </div>
  );
}
