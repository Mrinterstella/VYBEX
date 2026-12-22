import type { CSSProperties, ReactNode } from "react";

export interface GlideSelectOption<T extends string = string> {
  value: T;
  label: ReactNode;
  tag?: string;
  disabled?: boolean;
}

export interface GlideSelectProps<T extends string = string> {
  options: GlideSelectOption<T>[];
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  onActiveChange?: (value: T | null) => void;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  maxHeight?: number | string;
  menuWidth?: number | string;
  align?: "left" | "right";
  surfaceColor?: string;
  highlightColor?: string;
  textColor?: string;
  accentColor?: string;
  glideMs?: number;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  triggerStyle?: CSSProperties;
  renderValue?: (option: GlideSelectOption<T>) => ReactNode;
}

export default function GlideSelect<T extends string = string>(
  props: GlideSelectProps<T>
): JSX.Element;
