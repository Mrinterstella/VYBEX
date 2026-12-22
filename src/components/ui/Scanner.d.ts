import type { CSSProperties } from "react";

export interface ScannerProps {
  color1?: string;
  color2?: string;
  color3?: string;
  speed?: number;
  sweepSpeed?: number;
  scale?: number;
  bandDensity?: number;
  lineWidth?: number;
  glow?: number;
  vignette?: number;
  scanline?: boolean;
  grain?: boolean;
  opacity?: number;
  mouseInteraction?: boolean;
  mouseMode?: "repel" | "attract";
  clickEffect?: "ping" | "none";
  intro?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function Scanner(props: ScannerProps): JSX.Element;
