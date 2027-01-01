import { z } from "zod";
import { CUSTOM_BULK_MIN_SHIRTS } from "@/lib/constants";

// ── AuditLog Action Keys (zero-schema-change versioned persistence) ──
export const STUDIO_DRAFT_AUDIT_ACTION = "WEBSITE_STUDIO_DRAFT_SAVED";
export const STUDIO_PUBLISHED_AUDIT_ACTION = "WEBSITE_STUDIO_PUBLISHED";
export const STUDIO_RESTORED_AUDIT_ACTION = "WEBSITE_STUDIO_VERSION_RESTORED";
export const STUDIO_ASSET_UPSERT_ACTION = "WEBSITE_STUDIO_ASSET_UPSERTED";
export const STUDIO_ASSET_DELETE_ACTION = "WEBSITE_STUDIO_ASSET_DELETED";

// ── Protected VYBEX Brand & Stage Invariants (Read-Only / Non-Overridable) ──
export const PROTECTED_DESIGN_INVARIANTS = {
  blackTeeStageBg: "#FFFFED",
  blackTeeStageBorder: "#E4E4C7",
  whiteTeeStageBg: "#0F1E3D",
  whiteTeeStageBorder: "#1E3A6D",
  woodenClosetHeading: "#FF0000",
  woodenClosetSelection: "#3B82F6",
  starBorderPinkLocked: true,
  navbarSignUpForbidden: true,
  bulkMinimumTotalShirts: CUSTOM_BULK_MIN_SHIRTS,
} as const;

// Safe font allowlist — intentionally excludes prohibited Inter, Geist, Space Grotesk
export const STUDIO_ALLOWED_FONTS = [
  "Plus Jakarta Sans",
  "Sora",
  "Syne",
  "DM Sans",
  "Outfit",
  "Cormorant Garamond",
  "JetBrains Mono",
] as const;

export type StudioFontFamily = (typeof STUDIO_ALLOWED_FONTS)[number];

export const STUDIO_PAGE_KEYS = [
  "home",
  "about",
  "contact",
  "faq",
  "privacy-policy",
  "terms",
  "shipping-policy",
  "refund-policy",
  "size-guide",
] as const;

export type StudioPageKey = (typeof STUDIO_PAGE_KEYS)[number];

export const STUDIO_SECTION_TYPES = [
  "hero_banner",
  "story_text",
  "featured_products",
  "featured_collections",
  "promo_banner",
  "cta_band",
  "faq_list",
  "values_grid",
  "spec_strip",
  "image_split",
] as const;

export type StudioSectionType = (typeof STUDIO_SECTION_TYPES)[number];

export type StudioAlignment = "left" | "center";
export type StudioSpacing = "compact" | "balanced" | "spacious";
export type StudioTone = "surface" | "elevated" | "accent" | "canvas";
export type StudioButtonVariant = "sharp" | "rounded" | "outline";

export interface StudioPalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  divider: string;
  inputBorder: string;
  heading: string;
  text: string;
  muted: string;
  accent: string;
  accentInk: string;
}

export interface StudioDesignSystem {
  lightPalette: StudioPalette;
  darkPalette: StudioPalette;
  headingFont: StudioFontFamily;
  bodyFont: StudioFontFamily;
  headingWeight: "600" | "700" | "800";
  bodySizePx: number;
  maxPageWidth: "1280px" | "1440px" | "1536px";
  sectionSpacing: StudioSpacing;
  buttonVariant: StudioButtonVariant;
  cardRadiusPx: 0 | 8 | 12 | 16;
}

export interface StudioNavLink {
  id: string;
  label: string;
  href: string;
  visible: boolean;
}

export interface StudioFooterColumn {
  id: string;
  heading: string;
  links: Array<{ id: string; label: string; href: string }>;
}

export interface StudioSocialLink {
  id: string;
  platform: "instagram" | "x" | "youtube" | "whatsapp" | "linkedin";
  label: string;
  href: string;
}

export interface StudioChromeConfig {
  logoText: string;
  logoAssetId: string | null;
  headerLayout: "centered" | "split";
  announcement: {
    enabled: boolean;
    text: string;
    href: string;
  };
  navLinks: StudioNavLink[];
  footer: {
    tagline: string;
    columns: StudioFooterColumn[];
    socialLinks: StudioSocialLink[];
    copyrightNote: string;
  };
}

export interface StudioSeoConfig {
  metaTitle: string;
  metaDescription: string;
  ogImageAssetId: string | null;
  canonicalPath: string;
  noIndex: boolean;
}

export interface StudioSectionVisibility {
  desktop: boolean;
  tablet: boolean;
  mobile: boolean;
}

export interface StudioSection {
  id: string;
  type: StudioSectionType;
  label: string;
  visible: boolean;
  visibility: StudioSectionVisibility;
  alignment: StudioAlignment;
  spacing: StudioSpacing;
  tone: StudioTone;
  data: {
    eyebrow?: string;
    heading?: string;
    subheading?: string;
    body?: string;
    primaryCtaLabel?: string;
    primaryCtaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
    assetId?: string | null;
    altText?: string;
    imageSide?: "left" | "right";
    imagePosition?: "center" | "top" | "bottom";
    maxItems?: number;
    items?: Array<{
      id: string;
      title: string;
      body: string;
      href?: string;
      meta?: string;
      assetId?: string | null;
    }>;
  };
}

export interface StudioPageConfig {
  key: StudioPageKey;
  route: string;
  title: string;
  seo: StudioSeoConfig;
  sections: StudioSection[];
}

export interface WebsiteStudioConfig {
  schemaVersion: 1;
  designSystem: StudioDesignSystem;
  chrome: StudioChromeConfig;
  pages: Record<StudioPageKey, StudioPageConfig>;
}

export interface StudioAssetRecord {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string;
  folder: string;
  focalPoint: "center" | "top" | "bottom";
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioPublishedVersion {
  id: string;
  version: number;
  note: string;
  publishedByEmail: string;
  publishedAt: string;
  config: WebsiteStudioConfig;
}

// ── Security & Sanitization Helpers ──────────────────────────────────

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizePlainText(raw: unknown, maxLen = 500): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

/**
 * Strictly allows safe relative paths (single leading `/`) or `https://` URLs.
 * Blocks `javascript:`, `vbscript:`, `data:`, protocol-relative `//`, and `http://`.
 */
export function isSafeStudioUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith("/") && !val.startsWith("//")) {
    return !/[\u0000-\u001F<>\\]/.test(val);
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function sanitizeStudioUrl(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return isSafeStudioUrl(trimmed) ? trimmed : fallback;
}

export function isForbiddenNavbarSignUpItem(label: string, href: string): boolean {
  const l = label.trim().toLowerCase();
  const h = href.trim().toLowerCase();
  if (/\b(sign[\s_-]?up|register|create\s+account|join\s+now)\b/i.test(l)) {
    return true;
  }
  if (/\/(signup|sign-up|register|create-account)(\b|\/|\?|#)/i.test(h)) {
    return true;
  }
  return false;
}

// ── Zod Validation Schemas ───────────────────────────────────────────

const hexSchema = z.string().regex(HEX_COLOR_RE, "Color must be #RRGGBB hex.");

const safeUrlSchema = z
  .string()
  .trim()
  .max(400)
  .refine((v) => isSafeStudioUrl(v), {
    message: "URL must be a relative path (/) or an https:// URL.",
  });

const paletteSchema = z.object({
  bg: hexSchema,
  surface: hexSchema,
  surfaceElevated: hexSchema,
  divider: hexSchema,
  inputBorder: hexSchema,
  heading: hexSchema,
  text: hexSchema,
  muted: hexSchema,
  accent: hexSchema,
  accentInk: hexSchema,
});

const sectionItemSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().max(200),
  body: z.string().max(1500),
  href: safeUrlSchema.optional(),
  meta: z.string().max(120).optional(),
  assetId: z.string().max(80).nullable().optional(),
});

const sectionSchema = z.object({
  id: z.string().min(1).max(60),
  type: z.enum(STUDIO_SECTION_TYPES),
  label: z.string().min(1).max(80),
  visible: z.boolean(),
  visibility: z.object({
    desktop: z.boolean(),
    tablet: z.boolean(),
    mobile: z.boolean(),
  }),
  alignment: z.enum(["left", "center"]),
  spacing: z.enum(["compact", "balanced", "spacious"]),
  tone: z.enum(["surface", "elevated", "accent", "canvas"]),
  data: z.object({
    eyebrow: z.string().max(120).optional(),
    heading: z.string().max(200).optional(),
    subheading: z.string().max(400).optional(),
    body: z.string().max(3000).optional(),
    primaryCtaLabel: z.string().max(60).optional(),
    primaryCtaHref: safeUrlSchema.optional(),
    secondaryCtaLabel: z.string().max(60).optional(),
    secondaryCtaHref: safeUrlSchema.optional(),
    assetId: z.string().max(80).nullable().optional(),
    altText: z.string().max(200).optional(),
    imageSide: z.enum(["left", "right"]).optional(),
    imagePosition: z.enum(["center", "top", "bottom"]).optional(),
    maxItems: z.number().int().min(1).max(12).optional(),
    items: z.array(sectionItemSchema).max(20).optional(),
  }),
});

const seoSchema = z.object({
  metaTitle: z.string().max(120),
  metaDescription: z.string().max(260),
  ogImageAssetId: z.string().max(80).nullable(),
  canonicalPath: safeUrlSchema,
  noIndex: z.boolean(),
});

const pageSchema = z.object({
  key: z.enum(STUDIO_PAGE_KEYS),
  route: z.string().min(1).max(80),
  title: z.string().min(1).max(100),
  seo: seoSchema,
  sections: z.array(sectionSchema).max(25),
});

export const websiteStudioConfigSchema = z
  .object({
    schemaVersion: z.literal(1),
    designSystem: z.object({
      lightPalette: paletteSchema,
      darkPalette: paletteSchema,
      headingFont: z.enum(STUDIO_ALLOWED_FONTS),
      bodyFont: z.enum(STUDIO_ALLOWED_FONTS),
      headingWeight: z.enum(["600", "700", "800"]),
      bodySizePx: z.number().int().min(14).max(18),
      maxPageWidth: z.enum(["1280px", "1440px", "1536px"]),
      sectionSpacing: z.enum(["compact", "balanced", "spacious"]),
      buttonVariant: z.enum(["sharp", "rounded", "outline"]),
      cardRadiusPx: z.union([z.literal(0), z.literal(8), z.literal(12), z.literal(16)]),
    }),
    chrome: z.object({
      logoText: z.string().trim().min(1).max(32),
      logoAssetId: z.string().max(80).nullable(),
      headerLayout: z.enum(["centered", "split"]),
      announcement: z.object({
        enabled: z.boolean(),
        text: z.string().max(160),
        href: safeUrlSchema,
      }),
      navLinks: z.array(
        z.object({
          id: z.string().min(1).max(60),
          label: z.string().trim().min(1).max(40),
          href: safeUrlSchema,
          visible: z.boolean(),
        })
      ).max(8),
      footer: z.object({
        tagline: z.string().max(260),
        columns: z.array(
          z.object({
            id: z.string().min(1).max(60),
            heading: z.string().trim().min(1).max(60),
            links: z.array(
              z.object({
                id: z.string().min(1).max(60),
                label: z.string().trim().min(1).max(50),
                href: safeUrlSchema,
              })
            ).max(10),
          })
        ).max(4),
        socialLinks: z.array(
          z.object({
            id: z.string().min(1).max(60),
            platform: z.enum(["instagram", "x", "youtube", "whatsapp", "linkedin"]),
            label: z.string().trim().min(1).max(40),
            href: safeUrlSchema,
          })
        ).max(6),
        copyrightNote: z.string().max(140),
      }),
    }),
    pages: z.object({
      home: pageSchema,
      about: pageSchema,
      contact: pageSchema,
      faq: pageSchema,
      "privacy-policy": pageSchema,
      terms: pageSchema,
      "shipping-policy": pageSchema,
      "refund-policy": pageSchema,
      "size-guide": pageSchema,
    }),
  })
  .superRefine((cfg, ctx) => {
    for (let i = 0; i < cfg.chrome.navLinks.length; i++) {
      const link = cfg.chrome.navLinks[i];
      if (isForbiddenNavbarSignUpItem(link.label, link.href)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["chrome", "navLinks", i],
          message:
            "Sign Up / Register links are forbidden in the VYBEX Navbar per master project rules.",
        });
      }
    }
  });

// ── Default Seed Configuration (Premium Editorial Atelier & Cinematic Digital Atelier) ──

export interface StudioThemePreset {
  id: string;
  mode: "light" | "dark";
  name: string;
  subtitle: string;
  palette: StudioPalette;
  headingFont: StudioFontFamily;
  bodyFont: StudioFontFamily;
  cardRadiusPx: 0 | 8 | 12 | 16;
  buttonVariant: StudioButtonVariant;
}

export const STUDIO_THEME_PRESETS: StudioThemePreset[] = [
  {
    id: "editorial-atelier-alabaster",
    mode: "light",
    name: "Editorial Atelier — Alabaster & Ink",
    subtitle: "60% warm alabaster · 30% linen & stone · 10% obsidian-espresso ink",
    palette: {
      bg: "#FAF8F4",
      surface: "#F0ECE4",
      surfaceElevated: "#FFFFFF",
      divider: "#D9D2C5",
      inputBorder: "#A89E8E",
      heading: "#181512",
      text: "#24201C",
      muted: "#645C53",
      accent: "#1F1B18",
      accentInk: "#FAF8F4",
    },
    headingFont: "Cormorant Garamond",
    bodyFont: "DM Sans",
    cardRadiusPx: 0,
    buttonVariant: "sharp",
  },
  {
    id: "editorial-porcelain-terracotta",
    mode: "light",
    name: "Editorial — Porcelain & Terracotta",
    subtitle: "60% gallery porcelain · 30% warm chalk · 10% fired terracotta",
    palette: {
      bg: "#FBF9F6",
      surface: "#F2ECE6",
      surfaceElevated: "#FFFFFF",
      divider: "#DDD2C8",
      inputBorder: "#9E8F82",
      heading: "#2A1F1A",
      text: "#2D2420",
      muted: "#67574E",
      accent: "#7D3E2B",
      accentInk: "#FBF9F6",
    },
    headingFont: "Cormorant Garamond",
    bodyFont: "Plus Jakarta Sans",
    cardRadiusPx: 0,
    buttonVariant: "outline",
  },
  {
    id: "editorial-parchment-cobalt",
    mode: "light",
    name: "Editorial — Ivory & Archival Navy",
    subtitle: "60% crisp ivory · 30% paper grey · 10% archival navy",
    palette: {
      bg: "#F8F8F5",
      surface: "#EEEEE9",
      surfaceElevated: "#FFFFFF",
      divider: "#D1D1CA",
      inputBorder: "#8F9299",
      heading: "#132035",
      text: "#1F242B",
      muted: "#545B66",
      accent: "#193052",
      accentInk: "#F8F8F5",
    },
    headingFont: "Sora",
    bodyFont: "DM Sans",
    cardRadiusPx: 0,
    buttonVariant: "sharp",
  },
  {
    id: "cinematic-digital-champagne",
    mode: "dark",
    name: "Cinematic Atelier — Obsidian & Champagne",
    subtitle: "60% deep obsidian · 30% smoked slate · 10% brushed champagne gold",
    palette: {
      bg: "#0C0C10",
      surface: "#15151C",
      surfaceElevated: "#1E1E28",
      divider: "#2C2C3A",
      inputBorder: "#4C4C60",
      heading: "#EFE3C8",
      text: "#F0EDF2",
      muted: "#9D98AA",
      accent: "#D4B475",
      accentInk: "#0C0C10",
    },
    headingFont: "Syne",
    bodyFont: "Plus Jakarta Sans",
    cardRadiusPx: 8,
    buttonVariant: "rounded",
  },
  {
    id: "cinematic-midnight-silver",
    mode: "dark",
    name: "Cinematic — Midnight & Silver",
    subtitle: "60% carbon midnight · 30% steel slate · 10% brushed platinum",
    palette: {
      bg: "#0B0E14",
      surface: "#131823",
      surfaceElevated: "#1B2231",
      divider: "#283246",
      inputBorder: "#48556F",
      heading: "#EEF2F7",
      text: "#DCE2EC",
      muted: "#94A0B5",
      accent: "#C8D3E4",
      accentInk: "#0B0E14",
    },
    headingFont: "Syne",
    bodyFont: "DM Sans",
    cardRadiusPx: 8,
    buttonVariant: "rounded",
  },
  {
    id: "cinematic-velvet-amber",
    mode: "dark",
    name: "Cinematic — Espresso Noir & Amber",
    subtitle: "60% smoked noir · 30% dark umber · 10% warm studio amber",
    palette: {
      bg: "#100C0B",
      surface: "#1A1412",
      surfaceElevated: "#251C19",
      divider: "#3A2C27",
      inputBorder: "#5E4941",
      heading: "#F3E0C6",
      text: "#F0E9E4",
      muted: "#AD9A90",
      accent: "#E0A865",
      accentInk: "#100C0B",
    },
    headingFont: "Outfit",
    bodyFont: "Plus Jakarta Sans",
    cardRadiusPx: 12,
    buttonVariant: "rounded",
  },
];

// ── WCAG 2.1 Relative Luminance & Contrast Helpers ───────────────────

export function computeRelativeLuminance(hex: string): number | null {
  const clean = hex.trim();
  if (!HEX_COLOR_RE.test(clean)) return null;
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(fgHex: string, bgHex: string): number | null {
  const l1 = computeRelativeLuminance(fgHex);
  const l2 = computeRelativeLuminance(bgHex);
  if (l1 === null || l2 === null) return null;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export type WcagContrastGrade = "AAA" | "AA" | "AA Large" | "Fail" | "Invalid";

export function evaluateContrastLevel(ratio: number | null): WcagContrastGrade {
  if (ratio === null) return "Invalid";
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA Large";
  return "Fail";
}

export function buildDefaultWebsiteStudioConfig(): WebsiteStudioConfig {
  return {
    schemaVersion: 1,
    designSystem: {
      lightPalette: {
        bg: "#FAF8F4",
        surface: "#F0ECE4",
        surfaceElevated: "#FFFFFF",
        divider: "#D9D2C5",
        inputBorder: "#A89E8E",
        heading: "#181512",
        text: "#24201C",
        muted: "#645C53",
        accent: "#1F1B18",
        accentInk: "#FAF8F4",
      },
      darkPalette: {
        bg: "#0C0C10",
        surface: "#15151C",
        surfaceElevated: "#1E1E28",
        divider: "#2C2C3A",
        inputBorder: "#4C4C60",
        heading: "#EFE3C8",
        text: "#F0EDF2",
        muted: "#9D98AA",
        accent: "#D4B475",
        accentInk: "#0C0C10",
      },
      headingFont: "Cormorant Garamond",
      bodyFont: "DM Sans",
      headingWeight: "700",
      bodySizePx: 15,
      maxPageWidth: "1440px",
      sectionSpacing: "spacious",
      buttonVariant: "sharp",
      cardRadiusPx: 0,
    },
    chrome: {
      logoText: "VYBEX",
      logoAssetId: null,
      headerLayout: "centered",
      announcement: {
        enabled: false,
        text: `Custom bulk orders start at ${CUSTOM_BULK_MIN_SHIRTS} shirts total across mixed colours and sizes.`,
        href: "/bulk-orders",
      },
      navLinks: [
        { id: "nav-dashboard", label: "Dashboard", href: "/", visible: true },
        { id: "nav-custom", label: "Custom", href: "/customizer", visible: true },
        { id: "nav-presets", label: "Preset Designs", href: "/preset-designs", visible: true },
        { id: "nav-closet", label: "My Closet", href: "/my-closet", visible: true },
      ],
      footer: {
        tagline:
          "Futuristic 3D streetwear studio & roll-based DTF T-shirt printing. Every design is inspected before film printing.",
        columns: [
          {
            id: "col-shop",
            heading: "Shop & 3D Studio",
            links: [
              { id: "fl-shop", label: "Shop All", href: "/shop" },
              { id: "fl-products", label: "Product Catalog", href: "/products" },
              { id: "fl-customizer", label: "3D T-Shirt Customizer", href: "/customizer" },
              { id: "fl-bulk", label: "Bulk & Team Orders", href: "/bulk-orders" },
              { id: "fl-cart", label: "Shopping Cart", href: "/cart" },
            ],
          },
          {
            id: "col-info",
            heading: "Studio Info",
            links: [
              { id: "fl-account", label: "My Account", href: "/account" },
              { id: "fl-support", label: "Support Centre", href: "/support" },
              { id: "fl-size", label: "Size Guide (Regular & Oversized)", href: "/size-guide" },
              { id: "fl-track", label: "Track Order", href: "/track-order" },
              { id: "fl-faq", label: "FAQ", href: "/faq" },
              { id: "fl-about", label: "About VYBEX", href: "/about" },
              { id: "fl-contact", label: "Contact Us", href: "/contact" },
            ],
          },
          {
            id: "col-legal",
            heading: "Policies & Operations",
            links: [
              { id: "fl-privacy", label: "Privacy Policy", href: "/privacy-policy" },
              { id: "fl-terms", label: "Terms & Conditions", href: "/terms" },
              { id: "fl-refund", label: "Refund & Replacement Policy", href: "/refund-policy" },
              { id: "fl-shipping", label: "Shipping Policy", href: "/shipping-policy" },
              { id: "fl-admin", label: "Admin Console", href: "/admin" },
            ],
          },
        ],
        socialLinks: [],
        copyrightNote: "All rights reserved.",
      },
    },
    pages: {
      home: {
        key: "home",
        route: "/",
        title: "Homepage",
        seo: {
          metaTitle: "VYBEX — Interactive Wardrobe & 3D Custom Streetwear Studio",
          metaDescription:
            "Browse BLACK and WHITE tees in the VYBEX wardrobe closet, customize across front and back in 3D, and save builds in My Closet.",
          ogImageAssetId: null,
          canonicalPath: "/",
          noIndex: false,
        },
        sections: [],
      },
      about: {
        key: "about",
        route: "/about",
        title: "About VYBEX",
        seo: {
          metaTitle: "About VYBEX — Premium Custom Streetwear Studio",
          metaDescription:
            "VYBEX is a custom streetwear and roll-based DTF T-shirt printing studio. Learn about our brand, production process, and values.",
          ogImageAssetId: null,
          canonicalPath: "/about",
          noIndex: false,
        },
        sections: [
          {
            id: "about-hero",
            type: "hero_banner",
            label: "About Hero",
            visible: true,
            visibility: { desktop: true, tablet: true, mobile: true },
            alignment: "left",
            spacing: "balanced",
            tone: "canvas",
            data: {
              eyebrow: "The Brand",
              heading: "VYBEX",
              subheading: "Premium custom streetwear and roll-based DTF T-shirt printing.",
            },
          },
          {
            id: "about-story",
            type: "story_text",
            label: "What We Do",
            visible: true,
            visibility: { desktop: true, tablet: true, mobile: true },
            alignment: "left",
            spacing: "balanced",
            tone: "surface",
            data: {
              heading: "What We Do",
              body: "VYBEX is a custom garment printing studio specialising in roll-based DTF (Direct to Film) printing on cotton streetwear blanks. Every job is quality-checked at the studio level — DPI resolution, background transparency, and roll placement — before the first metre of film is printed.",
            },
          },
          {
            id: "about-values",
            type: "values_grid",
            label: "Studio Values",
            visible: true,
            visibility: { desktop: true, tablet: true, mobile: true },
            alignment: "left",
            spacing: "balanced",
            tone: "elevated",
            data: {
              heading: "Studio Values",
              items: [
                {
                  id: "val-1",
                  title: "Honest Quality",
                  body: "No promises on specifications we cannot verify. Fabric GSM, composition, and production settings stay marked as placeholders until confirmed.",
                },
                {
                  id: "val-2",
                  title: "Transparent Production",
                  body: "Every production job has a full audit trail from artwork upload through DTF roll export to dispatch.",
                },
                {
                  id: "val-3",
                  title: "WhatsApp-First Service",
                  body: "We confirm every order personally over WhatsApp before film printing begins.",
                },
              ],
            },
          },
          {
            id: "about-specs",
            type: "spec_strip",
            label: "Studio Specifications",
            visible: true,
            visibility: { desktop: true, tablet: true, mobile: true },
            alignment: "center",
            spacing: "balanced",
            tone: "accent",
            data: {
              eyebrow: "Studio Specification (Configurable)",
              items: [
                { id: "sp-1", title: "DTF Roll", body: "Roll-Based Print", meta: "Width configured in Admin" },
                { id: "sp-2", title: "DPI Target", body: "300 DPI", meta: "Configurable in Admin" },
                { id: "sp-3", title: "Fits", body: "2 Silhouettes", meta: "Regular & Oversized" },
                { id: "sp-4", title: "Colours", body: "2 Colourways", meta: "Black & White" },
              ],
            },
          },
        ],
      },
      contact: {
        key: "contact",
        route: "/contact",
        title: "Contact Us",
        seo: {
          metaTitle: "Contact Us",
          metaDescription:
            "Get in touch with the VYBEX studio for custom print enquiries, general questions, or project consultations.",
          ogImageAssetId: null,
          canonicalPath: "/contact",
          noIndex: false,
        },
        sections: [],
      },
      faq: {
        key: "faq",
        route: "/faq",
        title: "FAQ",
        seo: {
          metaTitle: "FAQ — Custom DTF Printing Questions",
          metaDescription:
            "Common questions about VYBEX DTF roll printing, artwork requirements, sizing, ordering, and delivery.",
          ogImageAssetId: null,
          canonicalPath: "/faq",
          noIndex: false,
        },
        sections: [
          {
            id: "faq-main",
            type: "faq_list",
            label: "Frequently Asked Questions",
            visible: true,
            visibility: { desktop: true, tablet: true, mobile: true },
            alignment: "left",
            spacing: "balanced",
            tone: "surface",
            data: {
              eyebrow: "Help & Support",
              heading: "Frequently Asked Questions",
              items: [
                {
                  id: "fq-1",
                  title: "What printing method does VYBEX use?",
                  body: "We use DTF (Direct to Film) roll-based printing. Your artwork is printed onto a PET film at high resolution, then heat-pressed onto the garment for vibrant, durable results on both Black and White fabrics.",
                },
                {
                  id: "fq-2",
                  title: "What is the minimum order quantity?",
                  body: `Standard ready-design tees can be ordered individually online. Custom bulk orders have a minimum of ${CUSTOM_BULK_MIN_SHIRTS} shirts total across the entire order (mixed colours, fits, and sizes are allowed where stock permits).`,
                },
                {
                  id: "fq-3",
                  title: "What file formats can I upload for my artwork?",
                  body: "PNG (recommended with transparent background), JPEG/JPG, WebP, and SVG. Upload PNG files with a transparent background at 300 DPI or higher at the intended print size for best results.",
                },
                {
                  id: "fq-4",
                  title: "What DPI resolution do I need?",
                  body: "We recommend 300 DPI at the final physical print size. The minimum acceptable is 150 DPI. If an image is lower resolution, the customizer warns you before proceeding. SVG vectors print at full quality.",
                },
                {
                  id: "fq-5",
                  title: "Does my artwork need a transparent background?",
                  body: "For Black tees and coloured artwork, a transparent background PNG is strongly recommended so the background box is not printed on the garment. Our checker warns if an opaque background is detected.",
                },
                {
                  id: "fq-6",
                  title: "Can I print on both the front and back?",
                  body: "Yes. The VYBEX customizer has independent Front and Back canvases with separate dimensions, placement, and automatic dual-side printing fee calculation.",
                },
                {
                  id: "fq-7",
                  title: "What garment fits and sizes are available?",
                  body: "Regular Fit and Oversized Fit, both available in sizes S, M, L, XL, and XXL across Black and White colourways.",
                },
                {
                  id: "fq-8",
                  title: "What fabric are the garments made from?",
                  body: "Cotton-based blanks — exact GSM and composition percentages are managed in Admin and displayed on each product page once confirmed.",
                },
                {
                  id: "fq-9",
                  title: "What are the maximum print dimensions?",
                  body: "Print zones are configurable. By default: Front zone approx. 28 × 36 cm, Back zone approx. 30 × 40 cm, within the usable DTF roll width.",
                },
                {
                  id: "fq-10",
                  title: "Do I confirm the artwork before printing?",
                  body: "Yes. Every order is reviewed personally over WhatsApp before payment or film printing begins.",
                },
                {
                  id: "fq-11",
                  title: "How do I track my order?",
                  body: "Use /track-order with your VYBEX-YYYYMMDD-XXXX order reference to view live status and history.",
                },
                {
                  id: "fq-12",
                  title: "Can I do bulk or team orders?",
                  body: `Yes. Use the Bulk Orders page to request a quote across mixed colours, fits, and sizes (minimum ${CUSTOM_BULK_MIN_SHIRTS} shirts total).`,
                },
              ],
            },
          },
        ],
      },
      "privacy-policy": {
        key: "privacy-policy",
        route: "/privacy-policy",
        title: "Privacy Policy",
        seo: {
          metaTitle: "Privacy Policy",
          metaDescription: "VYBEX privacy policy — how we collect, use, and protect your personal data.",
          ogImageAssetId: null,
          canonicalPath: "/privacy-policy",
          noIndex: false,
        },
        sections: [],
      },
      terms: {
        key: "terms",
        route: "/terms",
        title: "Terms & Conditions",
        seo: {
          metaTitle: "Terms & Conditions",
          metaDescription: "VYBEX terms and conditions for custom and standard T-shirt orders.",
          ogImageAssetId: null,
          canonicalPath: "/terms",
          noIndex: false,
        },
        sections: [],
      },
      "shipping-policy": {
        key: "shipping-policy",
        route: "/shipping-policy",
        title: "Shipping Policy",
        seo: {
          metaTitle: "Shipping Policy",
          metaDescription: "Dispatch timelines, packaging, and shipping details for VYBEX orders.",
          ogImageAssetId: null,
          canonicalPath: "/shipping-policy",
          noIndex: false,
        },
        sections: [],
      },
      "refund-policy": {
        key: "refund-policy",
        route: "/refund-policy",
        title: "Refund & Replacement Policy",
        seo: {
          metaTitle: "Refund & Replacement Policy",
          metaDescription: "How VYBEX handles print defects, replacements, and custom order cancellations.",
          ogImageAssetId: null,
          canonicalPath: "/refund-policy",
          noIndex: false,
        },
        sections: [],
      },
      "size-guide": {
        key: "size-guide",
        route: "/size-guide",
        title: "Size Guide",
        seo: {
          metaTitle: "Size Guide — Regular & Oversized",
          metaDescription: "Measurement tables for VYBEX Regular and Oversized cotton T-shirt silhouettes.",
          ogImageAssetId: null,
          canonicalPath: "/size-guide",
          noIndex: false,
        },
        sections: [],
      },
    },
  };
}

// ── Reusable Section Library Templates ───────────────────────────────

export interface StudioSectionTemplate {
  type: StudioSectionType;
  label: string;
  description: string;
  defaultData: StudioSection["data"];
  defaultTone: StudioTone;
  defaultAlignment: StudioAlignment;
}

export const STUDIO_SECTION_TEMPLATES: StudioSectionTemplate[] = [
  {
    type: "hero_banner",
    label: "Hero Banner",
    description: "Editorial headline, subheading, and up to two action buttons.",
    defaultTone: "canvas",
    defaultAlignment: "left",
    defaultData: {
      eyebrow: "VYBEX Studio",
      heading: "Crafted for Streetwear Print Precision",
      subheading: "Roll-based DTF T-shirt printing with studio artwork inspection before every run.",
      primaryCtaLabel: "Explore Bulk Quotes",
      primaryCtaHref: "/bulk-orders",
      secondaryCtaLabel: "Browse Presets",
      secondaryCtaHref: "/preset-designs",
    },
  },
  {
    type: "story_text",
    label: "Brand Story Block",
    description: "Clean single-column storytelling section with eyebrow and body copy.",
    defaultTone: "surface",
    defaultAlignment: "left",
    defaultData: {
      eyebrow: "Studio Craft",
      heading: "Built for Small Drops and Team Runs",
      body: "Whether ordering a single ready-design garment or a custom bulk batch of 10+ shirts mixed across colours and sizes, every print is verified for sharpness, contrast, and placement before pressing.",
    },
  },
  {
    type: "promo_banner",
    label: "Campaign Banner",
    description: "Focused promotional callout strip for launches or bulk reminders.",
    defaultTone: "accent",
    defaultAlignment: "center",
    defaultData: {
      eyebrow: "Bulk Studio",
      heading: `Custom Bulk Orders Starting at ${CUSTOM_BULK_MIN_SHIRTS} Shirts Total`,
      body: "Mix Black & White colourways, Regular & Oversized fits, and S–XXL sizes in a single quote.",
      primaryCtaLabel: "Calculate Bulk Quote",
      primaryCtaHref: "/bulk-orders",
    },
  },
  {
    type: "cta_band",
    label: "Call to Action Band",
    description: "Action strip pointing visitors to approved studio flows.",
    defaultTone: "elevated",
    defaultAlignment: "center",
    defaultData: {
      heading: "Ready to Review Your Next Order?",
      body: "Reach our studio team or open the tracked Support Centre for sizing and artwork guidance.",
      primaryCtaLabel: "Open Support Centre",
      primaryCtaHref: "/support",
      secondaryCtaLabel: "Contact Studio",
      secondaryCtaHref: "/contact",
    },
  },
  {
    type: "featured_collections",
    label: "Featured Collections",
    description: "Structured cards linking to approved collections or routes.",
    defaultTone: "surface",
    defaultAlignment: "left",
    defaultData: {
      heading: "Curated Studio Releases",
      subheading: "Approved collections and garment programmes.",
      items: [
        { id: "col-1", title: "Preset Designs", body: "Ready-to-wear fixed designs crafted in-house.", href: "/preset-designs" },
        { id: "col-2", title: "Custom Bulk Runs", body: `Mixed-size custom runs starting at ${CUSTOM_BULK_MIN_SHIRTS} shirts.`, href: "/bulk-orders" },
      ],
    },
  },
  {
    type: "featured_products",
    label: "Featured Products Callout",
    description: "Configurable featured products heading synced to live catalog.",
    defaultTone: "canvas",
    defaultAlignment: "left",
    defaultData: {
      heading: "Featured Blanks & Releases",
      subheading: "Live catalog items controlled from Products & Sizing.",
      maxItems: 4,
      primaryCtaLabel: "View Catalog",
      primaryCtaHref: "/products",
    },
  },
  {
    type: "image_split",
    label: "Image & Text Split",
    description: "Responsive two-column media asset showcase with alt text.",
    defaultTone: "surface",
    defaultAlignment: "left",
    defaultData: {
      eyebrow: "Lookbook",
      heading: "Printed to Hold Every Line",
      body: "Upload or pick a Studio asset from the Media Library and configure focal positioning.",
      assetId: null,
      altText: "VYBEX studio print showcase",
      imageSide: "right",
      imagePosition: "center",
      primaryCtaLabel: "Open Showroom",
      primaryCtaHref: "/showroom",
    },
  },
  {
    type: "values_grid",
    label: "Values / Highlights List",
    description: "Structured studio commitments or key feature statements.",
    defaultTone: "elevated",
    defaultAlignment: "left",
    defaultData: {
      heading: "Why Studios Choose VYBEX",
      items: [
        { id: "vg-1", title: "Manual QC Before Print", body: "Every uploaded design is checked for DPI and transparency." },
        { id: "vg-2", title: "WhatsApp Confirmation", body: "No payment is requested until final details are approved." },
      ],
    },
  },
  {
    type: "spec_strip",
    label: "Specification Strip",
    description: "Compact row of factual studio specifications.",
    defaultTone: "accent",
    defaultAlignment: "center",
    defaultData: {
      eyebrow: "Specifications",
      items: [
        { id: "ss-1", title: "Method", body: "DTF Roll", meta: "Studio managed" },
        { id: "ss-2", title: "Sizes", body: "S – XXL", meta: "Regular & Oversized" },
      ],
    },
  },
  {
    type: "faq_list",
    label: "FAQ Accordion",
    description: "Expandable question-and-answer block for help pages.",
    defaultTone: "surface",
    defaultAlignment: "left",
    defaultData: {
      heading: "Common Questions",
      items: [
        { id: "fa-1", title: "How does payment work?", body: "Orders are confirmed manually over WhatsApp before any payment is requested." },
      ],
    },
  },
];

export function collectReferencedAssetIds(cfg: WebsiteStudioConfig): Set<string> {
  const ids = new Set<string>();
  if (cfg.chrome.logoAssetId) ids.add(cfg.chrome.logoAssetId);
  for (const page of Object.values(cfg.pages)) {
    if (page.seo.ogImageAssetId) ids.add(page.seo.ogImageAssetId);
    for (const sec of page.sections) {
      if (sec.data.assetId) ids.add(sec.data.assetId);
      for (const item of sec.data.items ?? []) {
        if (item.assetId) ids.add(item.assetId);
      }
    }
  }
  return ids;
}

/**
 * Generates a strictly allowlisted CSS custom-property map for server-side theme overrides.
 * Zero arbitrary CSS strings — only validated #RRGGBB hex colors and enum lengths.
 */
export function buildSafeDesignTokenVars(
  ds: StudioDesignSystem,
  theme: "light" | "dark"
): Record<string, string> {
  const pal = theme === "dark" ? ds.darkPalette : ds.lightPalette;
  return {
    "--vx-bg": sanitizeHexColor(pal.bg, theme === "dark" ? "#0C0C10" : "#FAF8F4"),
    "--vx-surface": sanitizeHexColor(pal.surface, theme === "dark" ? "#15151C" : "#F0ECE4"),
    "--vx-surface-elevated": sanitizeHexColor(pal.surfaceElevated, theme === "dark" ? "#1E1E28" : "#FFFFFF"),
    "--vx-divider": sanitizeHexColor(pal.divider, theme === "dark" ? "#2C2C3A" : "#D9D2C5"),
    "--vx-input-border": sanitizeHexColor(pal.inputBorder, theme === "dark" ? "#4C4C60" : "#A89E8E"),
    "--vx-heading": sanitizeHexColor(pal.heading, theme === "dark" ? "#EFE3C8" : "#181512"),
    "--vx-text": sanitizeHexColor(pal.text, theme === "dark" ? "#F0EDF2" : "#24201C"),
    "--vx-muted": sanitizeHexColor(pal.muted, theme === "dark" ? "#9D98AA" : "#645C53"),
    "--vx-accent": sanitizeHexColor(pal.accent, theme === "dark" ? "#D4B475" : "#1F1B18"),
    "--vx-accent-ink": sanitizeHexColor(pal.accentInk, theme === "dark" ? "#0C0C10" : "#FAF8F4"),
  };
}
