export type PrintSide = "front" | "back" | "leftSleeve" | "rightSleeve";

export type ArtworkSourceType = "none" | "library" | "upload";

export interface SideArtworkConfig {
  sourceType: ArtworkSourceType;
  designSlug: string | null;
  designTitle: string | null;
  designPath: string | null;
  uploadId: string | null;
  uploadPreviewUrl: string | null;
  uploadFilename: string | null;
  nativeWidthPx: number | null;
  nativeHeightPx: number | null;
  hasAlpha: boolean;
  opaqueBoxSuspected: boolean;
  avgLuminance: number | null;
  /** Normalized center X within print zone: 0 (left) to 1 (right), 0.5 centered */
  xPercent: number;
  /** Normalized center Y within print zone: 0 (top) to 1 (bottom), 0.5 centered */
  yPercent: number;
  /** Physical width on garment in cm */
  widthCm: number;
  /** Physical height on garment in cm */
  heightCm: number;
  /** Rotation angle in degrees (-180..180) */
  rotationDeg: number;
}

export interface SideTextConfig {
  enabled: boolean;
  text: string;
  fontFamily: string;
  fontWeight: number;
  thickness?: number;
  colorHex: string;
  fontSizeCm: number;
  letterSpacingEm: number;
  xPercent: number;
  yPercent: number;
  rotationDeg: number;
}

export interface LayerCropRect {
  x: number; // normalized 0..1 from source left
  y: number; // normalized 0..1 from source top
  w: number; // normalized 0.05..1
  h: number; // normalized 0.05..1
}

export interface StudioLayerItem {
  id: string;
  name: string;
  kind: "artwork" | "sticker" | "text" | "design";
  surface: PrintSide;
  xPercent: number;
  yPercent: number;
  widthCm: number;
  heightCm: number;
  defaultWidthCm?: number;
  defaultHeightCm?: number;
  rotationDeg: number;
  visible: boolean;
  locked: boolean;
  flipX?: boolean;
  flipY?: boolean;
  groupId?: string | null;
  crop?: LayerCropRect | null;
  src?: string | null;
  designSlug?: string | null;
  uploadId?: string | null;
  uploadFilename?: string | null;
  text?: string;
  fontFamily?: string;
  fontWeight?: number;
  thickness?: number;
  colorHex?: string;
  fontSizeCm?: number;
  nativeWidthPx?: number | null;
  nativeHeightPx?: number | null;
  hasAlpha?: boolean;
  avgLuminance?: number | null;
}

export interface PrintSideConfig {
  artwork: SideArtworkConfig;
  text: SideTextConfig;
  layers?: StudioLayerItem[];
}

export interface TShirtCustomConfig {
  front: PrintSideConfig;
  back: PrintSideConfig;
  leftSleeve?: PrintSideConfig;
  rightSleeve?: PrintSideConfig;
  rightsDeclared: boolean;
  rightsDeclaredAt: string | null;
  customerPrintNotes: string;
}

export interface DpiAssessment {
  effectiveDpi: number;
  status: "VECTOR" | "EXCELLENT" | "ACCEPTABLE" | "LOW_RES_WARNING";
  message: string;
}

export interface SideQualityReport {
  side: PrintSide;
  hasContent: boolean;
  dpi: DpiAssessment;
  transparencyWarning: string | null;
  contrastWarning: string | null;
  rollWidthWarning: string | null;
  physicalWidthCm: number;
  physicalHeightCm: number;
}

export function createDefaultSideConfig(): PrintSideConfig {
  return {
    artwork: {
      sourceType: "none",
      designSlug: null,
      designTitle: null,
      designPath: null,
      uploadId: null,
      uploadPreviewUrl: null,
      uploadFilename: null,
      nativeWidthPx: null,
      nativeHeightPx: null,
      hasAlpha: true,
      opaqueBoxSuspected: false,
      avgLuminance: null,
      xPercent: 0.5,
      yPercent: 0.42,
      widthCm: 20,
      heightCm: 20,
      rotationDeg: 0,
    },
    text: {
      enabled: false,
      text: "",
      fontFamily: "Space Grotesk",
      fontWeight: 700,
      colorHex: "#C8FF00",
      fontSizeCm: 3.2,
      letterSpacingEm: 0.08,
      xPercent: 0.5,
      yPercent: 0.78,
      rotationDeg: 0,
    },
  };
}

export function createDefaultCustomConfig(): TShirtCustomConfig {
  return {
    front: createDefaultSideConfig(),
    back: createDefaultSideConfig(),
    rightsDeclared: false,
    rightsDeclaredAt: null,
    customerPrintNotes: "",
  };
}
