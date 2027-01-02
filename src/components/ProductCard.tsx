import React from "react";
import Link from "next/link";
import { ArrowUpRight, SlidersHorizontal } from "lucide-react";

export interface ProductCardProps {
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  basePriceMinor: number;
  priceIsPlaceholder: boolean;
  fabricGsmLabel: string;
  fabricIsPlaceholder: boolean;
  currencySymbol: string;
  currencyCode: string;
  featured?: boolean;
}

export function ProductCard(props: ProductCardProps) {
  return (
    <article className="group border border-vx-border bg-vx-surface rounded-[var(--vx-radius)] flex flex-col justify-between transition-all duration-300 hover:border-vx-border-strong hover:shadow-editorial">
      <div>
        <div className="relative aspect-[4/3] bg-vx-surface-2 text-vx-ink p-6 flex flex-col justify-between overflow-hidden border-b border-vx-border rounded-t-[var(--vx-radius)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-vx-muted">
              {props.category}
            </span>
            {props.featured && (
              <span className="bg-vx-accent text-vx-accent-ink font-mono text-[10px] font-bold uppercase px-2 py-0.5">
                Featured
              </span>
            )}
          </div>

          <div className="my-auto flex items-center justify-center gap-5 transition-transform duration-300 group-hover:scale-[1.03]">
            <svg viewBox="0 0 120 130" className="w-24 h-28 drop-shadow-md">
              <path
                d="M36 16 L48 12 Q60 22 72 12 L84 16 L108 32 L98 56 L86 50 L86 116 L34 116 L34 50 L22 56 L12 32 Z"
                fill="#111114"
                stroke="rgba(212,180,117,0.35)"
                strokeWidth="1.2"
              />
              <rect
                x="44"
                y="40"
                width="32"
                height="40"
                fill="none"
                stroke="#D4B475"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
            </svg>
            <svg viewBox="0 0 120 130" className="w-24 h-28 drop-shadow-md">
              <path
                d="M32 16 L48 12 Q60 22 72 12 L88 16 L114 36 L102 62 L88 54 L88 118 L32 118 L32 54 L18 62 L6 36 Z"
                fill="#FAF8F4"
                stroke="rgba(24,21,18,0.22)"
                strokeWidth="1.2"
              />
              <rect
                x="42"
                y="38"
                width="36"
                height="44"
                fill="none"
                stroke="#8C4A32"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-vx-muted">
            <span>BLACK / PEARL WHITE</span>
            <span>REGULAR / OVERSIZED · S–XXL</span>
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-vx-heading leading-tight">
              <Link href={`/products/${props.slug}`} className="hover:underline">
                {props.name}
              </Link>
            </h3>
          </div>

          <p className="text-sm text-vx-muted line-clamp-2">{props.subtitle}</p>

          <div className="pt-1 font-mono text-[11px] text-vx-muted">
            Fabric: {props.fabricGsmLabel}
            {props.fabricIsPlaceholder ? " (Placeholder)" : ""}
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 pt-2 flex items-center gap-2">
        <Link
          href={`/products/${props.slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-vx-border-strong text-xs font-mono uppercase tracking-wider text-vx-ink rounded-[var(--vx-radius-sm)] hover:bg-vx-surface-2 transition-colors"
        >
          3D View <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href={`/customizer?product=${encodeURIComponent(props.slug)}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-vx-accent text-vx-accent-ink text-xs font-mono font-bold uppercase tracking-wider rounded-[var(--vx-radius-sm)] hover:opacity-90 transition-opacity"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" /> Customize
        </Link>
      </div>
    </article>
  );
}
