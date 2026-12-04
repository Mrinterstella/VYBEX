import type { Metadata } from "next";
import { PersonalClosetWorkbench } from "@/components/closet/PersonalClosetWorkbench";

export const metadata: Metadata = {
  title: "My Closet | VYBEX Saved Wardrobe",
  description:
    "View, edit, duplicate, version, share, compare, and reorder your customized VYBEX T-shirts.",
};

export default function MyClosetPage() {
  return <PersonalClosetWorkbench modeTitle="MY CLOSET" />;
}
