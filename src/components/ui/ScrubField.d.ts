import type { CSSProperties, ReactNode } from "react";

export interface ScrubFieldProps {
  label?: ReactNode;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange?: (value: number) => void;
  accentColor?: string;
  className?: string;
  style?: CSSProperties;
}

export default function ScrubField(props: ScrubFieldProps): JSX.Element;
