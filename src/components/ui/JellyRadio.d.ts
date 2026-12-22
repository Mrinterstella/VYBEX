import type { CSSProperties, ReactNode } from "react";

export interface JellyRadioItem<T extends string | number = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  title?: string;
}

export interface JellyRadioProps<T extends string | number = string> {
  items: JellyRadioItem<T>[];
  value?: T | null;
  defaultValue?: T;
  onChange?: (value: T) => void;
  allowNone?: boolean;
  disabled?: boolean;
  chipColor?: string;
  activeColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: "sm" | "md";
  gap?: number;
  radius?: number;
  swell?: number;
  barge?: number;
  shrink?: number;
  jelly?: number;
  bounce?: number;
  stagger?: number;
  stiffness?: number;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

export default function JellyRadio<T extends string | number = string>(
  props: JellyRadioProps<T>
): JSX.Element;
