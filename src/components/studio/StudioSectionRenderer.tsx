"use client";

import React from "react";
import Link from "next/link";
import {
  isSafeStudioUrl,
  type StudioButtonVariant,
  type StudioSection,
} from "@/lib/website-studio";

export interface StudioSectionRendererProps {
  sections: StudioSection[];
  buttonVariant?: StudioButtonVariant;
  cardRadiusPx?: 0 | 8 | 12 | 16;
  maxPageWidth?: "1280px" | "1440px" | "1536px";
  /** Preview-only interactive selection inside Website Studio */
  previewMode?: boolean;
  previewViewport?: "desktop" | "tablet" | "mobile";
  previewTheme?: "light" | "dark";
  previewStyleVars?: React.CSSProperties;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
}

function getSpacingClass(spacing: StudioSection["spacing"]): string {
  switch (spacing) {
    case "compact":
      return "py-8 sm:py-10";
    case "spacious":
      return "py-16 sm:py-24";
    case "balanced":
    default:
      return "py-12 sm:py-16";
  }
}

function getToneClass(tone: StudioSection["tone"]): string {
  switch (tone) {
    case "surface":
      return "bg-vx-surface text-vx-text border-y border-vx-divider";
    case "elevated":
      return "bg-vx-surface-elevated text-vx-text border-y border-vx-divider";
    case "accent":
      return "bg-vx-accent text-vx-accent-ink";
    case "canvas":
    default:
      return "bg-transparent text-vx-text";
  }
}

function getButtonClass(
  variant: StudioButtonVariant,
  primary: boolean,
  onAccentTone: boolean
): string {
  const radius = variant === "rounded" ? "rounded-md" : "rounded-none";
  if (onAccentTone) {
    return primary
      ? `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider border border-vx-accent-ink bg-vx-accent-ink text-vx-accent transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent-ink ${radius}`
      : `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono uppercase tracking-wider border border-vx-accent-ink/70 text-vx-accent-ink transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-accent-ink ${radius}`;
  }
  if (variant === "outline") {
    return primary
      ? `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider border-2 border-vx-accent text-vx-heading hover:bg-vx-accent hover:text-vx-accent-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-heading ${radius}`
      : `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono uppercase tracking-wider border border-vx-input-border text-vx-text hover:bg-vx-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-heading ${radius}`;
  }
  return primary
    ? `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider bg-vx-accent text-vx-accent-ink hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-heading ${radius}`
    : `inline-flex items-center justify-center px-5 py-2.5 text-xs font-mono uppercase tracking-wider border border-vx-input-border text-vx-text hover:bg-vx-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vx-heading ${radius}`;
}

function getCardRadiusClass(radiusPx: 0 | 8 | 12 | 16): string {
  switch (radiusPx) {
    case 8:
      return "rounded-lg";
    case 12:
      return "rounded-xl";
    case 16:
      return "rounded-2xl";
    case 0:
    default:
      return "rounded-none";
  }
}

function getMaxWidthClass(maxWidth: "1280px" | "1440px" | "1536px"): string {
  switch (maxWidth) {
    case "1280px":
      return "max-w-7xl";
    case "1536px":
      return "max-w-[1536px]";
    case "1440px":
    default:
      return "max-w-[1440px]";
  }
}

function getVisibilityClasses(sec: StudioSection): string {
  const { desktop, tablet, mobile } = sec.visibility;
  const mobileCls = mobile ? "block" : "hidden";
  const tabletCls = tablet ? "md:block" : "md:hidden";
  const desktopCls = desktop ? "lg:block" : "lg:hidden";
  return `${mobileCls} ${tabletCls} ${desktopCls}`;
}

function getObjectPositionClass(pos?: "center" | "top" | "bottom"): string {
  if (pos === "top") return "object-top";
  if (pos === "bottom") return "object-bottom";
  return "object-center";
}

function StudioLink({
  href,
  className,
  children,
  previewMode,
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
  previewMode?: boolean;
}) {
  if (!href || !isSafeStudioUrl(href)) return null;
  if (previewMode) {
    return (
      <span className={className} role="presentation">
        {children}
      </span>
    );
  }
  if (href.startsWith("https://")) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function assetUrl(assetId?: string | null): string | null {
  if (!assetId || !/^wsa_[a-f0-9]{16}$/.test(assetId)) return null;
  return `/api/website-studio/assets/${assetId}`;
}

function renderSectionBody(
  sec: StudioSection,
  opts: {
    buttonVariant: StudioButtonVariant;
    cardRadiusClass: string;
    previewMode: boolean;
  }
) {
  const { data } = sec;
  const onAccent = sec.tone === "accent";
  const alignCenter = sec.alignment === "center";
  const headingColor = onAccent ? "text-vx-accent-ink" : "text-vx-heading";
  const mutedColor = onAccent ? "text-vx-accent-ink/85" : "text-vx-muted";
  const textColor = onAccent ? "text-vx-accent-ink" : "text-vx-text";
  const borderClass = onAccent ? "border-vx-accent-ink/30" : "border-vx-divider";

  const ctas = (data.primaryCtaLabel || data.secondaryCtaLabel) && (
    <div
      className={`mt-6 flex flex-wrap gap-3 ${
        alignCenter ? "justify-center" : "justify-start"
      }`}
    >
      {data.primaryCtaLabel && data.primaryCtaHref && (
        <StudioLink
          href={data.primaryCtaHref}
          className={getButtonClass(opts.buttonVariant, true, onAccent)}
          previewMode={opts.previewMode}
        >
          {data.primaryCtaLabel}
        </StudioLink>
      )}
      {data.secondaryCtaLabel && data.secondaryCtaHref && (
        <StudioLink
          href={data.secondaryCtaHref}
          className={getButtonClass(opts.buttonVariant, false, onAccent)}
          previewMode={opts.previewMode}
        >
          {data.secondaryCtaLabel}
        </StudioLink>
      )}
    </div>
  );

  const imgSrc = assetUrl(data.assetId);

  switch (sec.type) {
    case "hero_banner":
      return (
        <div className={alignCenter ? "text-center max-w-3xl mx-auto" : "max-w-3xl"}>
          {data.eyebrow && (
            <p className={`font-mono text-xs uppercase tracking-[0.2em] mb-3 ${mutedColor}`}>
              {data.eyebrow}
            </p>
          )}
          {data.heading && (
            <h2 className={`font-display text-4xl sm:text-5xl font-bold tracking-tight ${headingColor}`}>
              {data.heading}
            </h2>
          )}
          {data.subheading && (
            <p className={`mt-4 text-lg leading-relaxed ${textColor}`}>
              {data.subheading}
            </p>
          )}
          {data.body && (
            <p className={`mt-3 text-sm leading-relaxed ${mutedColor}`}>{data.body}</p>
          )}
          {ctas}
          {imgSrc && (
            <div className={`mt-8 overflow-hidden border ${borderClass} ${opts.cardRadiusClass}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imgSrc}
                alt={data.altText || data.heading || "VYBEX banner"}
                className={`w-full max-h-[420px] object-cover ${getObjectPositionClass(data.imagePosition)}`}
              />
            </div>
          )}
        </div>
      );

    case "story_text":
      return (
        <div className={alignCenter ? "text-center max-w-3xl mx-auto" : "max-w-3xl"}>
          {data.eyebrow && (
            <p className={`font-mono text-xs uppercase tracking-[0.2em] mb-2 ${mutedColor}`}>
              {data.eyebrow}
            </p>
          )}
          {data.heading && (
            <h2 className={`font-display text-2xl sm:text-3xl font-bold ${headingColor}`}>
              {data.heading}
            </h2>
          )}
          {data.subheading && (
            <p className={`mt-2 text-base font-medium ${textColor}`}>{data.subheading}</p>
          )}
          {data.body && (
            <p className={`mt-4 text-sm sm:text-base leading-relaxed whitespace-pre-line ${mutedColor}`}>
              {data.body}
            </p>
          )}
          {ctas}
        </div>
      );

    case "promo_banner":
    case "cta_band":
      return (
        <div className={alignCenter ? "text-center max-w-3xl mx-auto" : "max-w-3xl"}>
          {data.eyebrow && (
            <p className={`font-mono text-[11px] uppercase tracking-[0.22em] mb-2 ${mutedColor}`}>
              {data.eyebrow}
            </p>
          )}
          {data.heading && (
            <h2 className={`font-display text-2xl sm:text-4xl font-bold tracking-tight ${headingColor}`}>
              {data.heading}
            </h2>
          )}
          {data.body && (
            <p className={`mt-3 text-sm sm:text-base leading-relaxed ${mutedColor}`}>
              {data.body}
            </p>
          )}
          {ctas}
        </div>
      );

    case "image_split": {
      const imageFirst = data.imageSide === "left";
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className={imageFirst ? "md:order-2" : "md:order-1"}>
            {data.eyebrow && (
              <p className={`font-mono text-xs uppercase tracking-[0.2em] mb-2 ${mutedColor}`}>
                {data.eyebrow}
              </p>
            )}
            {data.heading && (
              <h2 className={`font-display text-2xl sm:text-3xl font-bold ${headingColor}`}>
                {data.heading}
              </h2>
            )}
            {data.body && (
              <p className={`mt-4 text-sm sm:text-base leading-relaxed whitespace-pre-line ${mutedColor}`}>
                {data.body}
              </p>
            )}
            {ctas}
          </div>
          <div
            className={`${imageFirst ? "md:order-1" : "md:order-2"} border ${borderClass} ${opts.cardRadiusClass} overflow-hidden bg-vx-surface-elevated min-h-[240px] flex items-center justify-center`}
          >
            {imgSrc ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imgSrc}
                alt={data.altText || data.heading || "VYBEX studio visual"}
                className={`w-full h-full max-h-[420px] object-cover ${getObjectPositionClass(data.imagePosition)}`}
              />
            ) : (
              <div className="p-10 text-center font-mono text-xs uppercase tracking-widest text-vx-muted">
                Select a Studio Media Asset
              </div>
            )}
          </div>
        </div>
      );
    }

    case "values_grid": {
      const items = data.items ?? [];
      return (
        <div className="space-y-6">
          <div className={alignCenter ? "text-center" : ""}>
            {data.eyebrow && (
              <p className={`font-mono text-xs uppercase tracking-[0.2em] mb-2 ${mutedColor}`}>
                {data.eyebrow}
              </p>
            )}
            {data.heading && (
              <h2 className={`font-display text-2xl sm:text-3xl font-bold ${headingColor}`}>
                {data.heading}
              </h2>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item) => (
              <div
                key={item.id}
                className={`p-5 border ${borderClass} ${opts.cardRadiusClass} ${
                  onAccent ? "bg-vx-accent-ink/10" : "bg-vx-surface"
                }`}
              >
                <h3 className={`font-display text-base font-bold ${headingColor}`}>
                  {item.title}
                </h3>
                <p className={`mt-2 text-sm leading-relaxed ${mutedColor}`}>
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "spec_strip": {
      const items = data.items ?? [];
      return (
        <div className="space-y-5">
          {data.eyebrow && (
            <p
              className={`font-mono text-xs uppercase tracking-[0.2em] ${
                alignCenter ? "text-center" : ""
              } ${mutedColor}`}
            >
              {data.eyebrow}
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                className={`border ${borderClass} ${opts.cardRadiusClass} p-4 ${
                  alignCenter ? "text-center" : "text-left"
                }`}
              >
                <div className={`font-mono text-[11px] uppercase tracking-wider ${mutedColor}`}>
                  {item.title}
                </div>
                <div className={`mt-1 font-display text-xl font-bold ${headingColor}`}>
                  {item.body}
                </div>
                {item.meta && (
                  <div className={`mt-1 font-mono text-[10px] ${mutedColor}`}>
                    {item.meta}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "featured_collections": {
      const items = data.items ?? [];
      return (
        <div className="space-y-6">
          <div className={alignCenter ? "text-center" : ""}>
            {data.heading && (
              <h2 className={`font-display text-2xl sm:text-3xl font-bold ${headingColor}`}>
                {data.heading}
              </h2>
            )}
            {data.subheading && (
              <p className={`mt-2 text-sm ${mutedColor}`}>{data.subheading}</p>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {items.map((item) => {
              const cardImg = assetUrl(item.assetId);
              return (
                <div
                  key={item.id}
                  className={`border ${borderClass} ${opts.cardRadiusClass} overflow-hidden flex flex-col justify-between ${
                    onAccent ? "bg-vx-accent-ink/10" : "bg-vx-surface-elevated"
                  }`}
                >
                  {cardImg && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={cardImg}
                      alt={item.title}
                      className="w-full h-48 object-cover border-b border-vx-divider"
                    />
                  )}
                  <div className="p-6 space-y-3">
                    <h3 className={`font-display text-xl font-bold ${headingColor}`}>
                      {item.title}
                    </h3>
                    <p className={`text-sm leading-relaxed ${mutedColor}`}>
                      {item.body}
                    </p>
                    {item.href && isSafeStudioUrl(item.href) && (
                      <div className="pt-2">
                        <StudioLink
                          href={item.href}
                          className={`font-mono text-xs font-bold uppercase tracking-wider underline underline-offset-4 ${headingColor}`}
                          previewMode={opts.previewMode}
                        >
                          Explore
                        </StudioLink>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case "featured_products":
      return (
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 border ${borderClass} ${opts.cardRadiusClass} p-6 ${
            onAccent ? "bg-vx-accent-ink/10" : "bg-vx-surface-elevated"
          }`}
        >
          <div className="space-y-2">
            {data.eyebrow && (
              <p className={`font-mono text-[11px] uppercase tracking-[0.2em] ${mutedColor}`}>
                {data.eyebrow}
              </p>
            )}
            {data.heading && (
              <h2 className={`font-display text-2xl font-bold ${headingColor}`}>
                {data.heading}
              </h2>
            )}
            {data.subheading && (
              <p className={`text-sm ${mutedColor}`}>{data.subheading}</p>
            )}
            <p className={`font-mono text-[11px] ${mutedColor}`}>
              Showing up to {data.maxItems ?? 4} active items from the live catalog.
            </p>
          </div>
          {data.primaryCtaLabel && data.primaryCtaHref && (
            <StudioLink
              href={data.primaryCtaHref}
              className={getButtonClass(opts.buttonVariant, true, onAccent)}
              previewMode={opts.previewMode}
            >
              {data.primaryCtaLabel}
            </StudioLink>
          )}
        </div>
      );

    case "faq_list": {
      const items = data.items ?? [];
      return (
        <div className="space-y-6 max-w-3xl mx-auto">
          <div className={alignCenter ? "text-center" : ""}>
            {data.eyebrow && (
              <p className={`font-mono text-xs uppercase tracking-[0.2em] mb-2 ${mutedColor}`}>
                {data.eyebrow}
              </p>
            )}
            {data.heading && (
              <h2 className={`font-display text-3xl sm:text-4xl font-bold ${headingColor}`}>
                {data.heading}
              </h2>
            )}
          </div>
          <div className="space-y-3">
            {items.map((item) => (
              <details
                key={item.id}
                className={`group border ${borderClass} ${opts.cardRadiusClass} ${
                  onAccent ? "bg-vx-accent-ink/10" : "bg-vx-surface-elevated"
                }`}
              >
                <summary
                  className={`flex items-center justify-between p-5 cursor-pointer list-none font-display font-bold text-base select-none gap-4 ${headingColor}`}
                >
                  <span>{item.title}</span>
                  <span
                    className={`shrink-0 group-open:rotate-45 transition-transform text-xl font-light leading-none ${mutedColor}`}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <div
                  className={`px-5 pb-5 pt-3 border-t ${borderClass} text-sm leading-relaxed whitespace-pre-line ${mutedColor}`}
                >
                  {item.body}
                </div>
              </details>
            ))}
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}

export function StudioSectionRenderer({
  sections,
  buttonVariant = "sharp",
  cardRadiusPx = 0,
  maxPageWidth = "1440px",
  previewMode = false,
  previewViewport = "desktop",
  previewTheme,
  previewStyleVars,
  selectedSectionId = null,
  onSelectSection,
}: StudioSectionRendererProps) {
  const cardRadiusClass = getCardRadiusClass(cardRadiusPx);
  const maxWidthClass = getMaxWidthClass(maxPageWidth);

  const visibleSections = previewMode
    ? sections
    : sections.filter((s) => s.visible);

  if (visibleSections.length === 0) {
    return null;
  }

  return (
    <div
      className={`w-full bg-vx-bg text-vx-text ${
        previewTheme === "dark" ? "dark" : ""
      }`}
      data-theme={previewTheme}
      style={previewStyleVars}
    >
      {visibleSections.map((sec) => {
        const hiddenInViewport =
          previewMode &&
          (!sec.visible ||
            (previewViewport === "desktop" && !sec.visibility.desktop) ||
            (previewViewport === "tablet" && !sec.visibility.tablet) ||
            (previewViewport === "mobile" && !sec.visibility.mobile));

        const visClass = previewMode ? "" : getVisibilityClasses(sec);
        const isSelected = previewMode && selectedSectionId === sec.id;

        return (
          <section
            key={sec.id}
            data-studio-section={sec.id}
            onClick={
              previewMode && onSelectSection
                ? (e) => {
                    e.stopPropagation();
                    onSelectSection(sec.id);
                  }
                : undefined
            }
            className={`${visClass} ${getToneClass(sec.tone)} ${getSpacingClass(
              sec.spacing
            )} ${
              previewMode
                ? `relative cursor-pointer transition-colors ${
                    isSelected
                      ? "ring-2 ring-inset ring-vx-accent"
                      : "hover:ring-1 hover:ring-inset hover:ring-vx-input-border"
                  } ${hiddenInViewport ? "opacity-45" : ""}`
                : ""
            }`}
          >
            {previewMode && (
              <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5 bg-vx-surface border border-vx-divider px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-vx-muted pointer-events-none">
                <span>{sec.label}</span>
                {hiddenInViewport && (
                  <span className="text-vx-heading font-bold">Hidden</span>
                )}
              </div>
            )}
            <div className={`${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8`}>
              {renderSectionBody(sec, {
                buttonVariant,
                cardRadiusClass,
                previewMode,
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
