import React from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/pricing";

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
    <article className="group border border-border-light bg-white flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 hover:border-obsidian hover:shadow-pearl">
      <div>
        <div className="relative aspect-[4/3] bg-pearl-studio text-obsidian p-6 flex flex-col justify-between overflow-hidden border-b border-border-light">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-steel">
              {props.category}
            </span>
            {props.featured && (
              <span className="bg-obsidian text-acid-lime font-mono text-[10px] font-bold uppercase px-2 py-0.5">
                Featured
              </span>
            )}
          </div>

          <div className="my-auto flex items-center justify-center gap-5 transition-transform duration-300 group-hover:scale-[1.03]">
            <svg viewBox="0 0 120 130" className="w-24 h-28 drop-shadow-md">
              <path
                d="M36 16 L48 12 Q60 22 72 12 L84 16 L108 32 L98 56 L86 50 L86 116 L34 116 L34 50 L22 56 L12 32 Z"
                fill="#0A0A0A"
                stroke="rgba(10,10,12,0.22)"
                strokeWidth="1.2"
              />
              <rect
                x="44"
                y="40"
                width="32"
                height="40"
                fill="none"
                stroke="#C8FF00"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
            </svg>
            <svg viewBox="0 0 120 130" className="w-24 h-28 drop-shadow-md">
              <path
                d="M32 16 L48 12 Q60 22 72 12 L88 16 L114 36 L102 62 L88 54 L88 118 L32 118 L32 54 L18 62 L6 36 Z"
                fill="#FFFFFF"
                stroke="rgba(10,10,12,0.22)"
                strokeWidth="1.2"
              />
              <rect
                x="42"
                y="38"
                width="36"
                height="44"
                fill="none"
                stroke="#0A0A0A"
                strokeDasharray="3 2"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-steel">
            <span>BLACK / PEARL WHITE</span>
            <span>REGULAR / OVERSIZED · S–XXL</span>
          </div>
        </div>

        <div className="p-5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-obsidian leading-tight">
              <Link href={`/products/${props.slug}`} className="hover:underline">
                {props.name}
              </Link>
            </h3>
            <div className="text-right shrink-0">
              <div className="font-mono font-bold text-sm text-obsidian">
                {formatMoney(props.basePriceMinor, props.currencySymbol, props.currencyCode)}
              </div>
              {props.priceIsPlaceholder && (
                <span className="text-[10px] font-mono text-ash uppercase">Est. Placeholder</span>
              )}
            </div>
          </div>

          <p className="text-sm text-ash line-clamp-2">{props.subtitle}</p>

          <div className="pt-1 font-mono text-[11px] text-ash">
            Fabric: {props.fabricGsmLabel}
            {props.fabricIsPlaceholder ? " (Placeholder)" : ""}
          </div>
        </div>
      </div>

      <div className="px-5 pb-5 pt-2 flex items-center gap-2">
        <Link
          href={`/products/${props.slug}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-obsidian text-xs font-mono uppercase tracking-wider text-obsidian hover:bg-obsidian hover:text-pearl transition-colors"
        >
          3D View <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href={`/customizer?product=${encodeURIComponent(props.slug)}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-obsidian text-pearl text-xs font-mono uppercase tracking-wider hover:bg-charcoal transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-acid-lime" /> Customize
        </Link>
      </div>
    </article>
  );
}
