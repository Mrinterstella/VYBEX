import type { ComponentType } from "react";
import { FolderHeart, LayoutDashboard, Palette, SlidersHorizontal } from "lucide-react";

export interface NavPageConfig {
  id: string;
  href: string;
  label: string;
  section: "Dashboard" | "Custom" | "Presets" | "Closet";
  icon: ComponentType<{ className?: string }>;
}

/** Single-source top navigation config: Dashboard, Custom, Preset Designs, My Closet. */
export const NAV_PAGES: NavPageConfig[] = [
  { id: "dashboard", href: "/", label: "Dashboard", section: "Dashboard", icon: LayoutDashboard },
  { id: "custom", href: "/customizer", label: "Custom", section: "Custom", icon: SlidersHorizontal },
  { id: "presets", href: "/preset-designs", label: "Preset Designs", section: "Presets", icon: Palette },
  { id: "closet", href: "/my-closet", label: "My Closet", section: "Closet", icon: FolderHeart },
];
