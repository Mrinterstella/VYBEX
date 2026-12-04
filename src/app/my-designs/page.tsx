import type { Metadata } from "next";
import { PersonalClosetWorkbench } from "@/components/closet/PersonalClosetWorkbench";

export const metadata: Metadata = {
  title: "My Designs | VYBEX Personal Studio Archive",
  description:
    "Browse your drafts, favourites, completed VYBEX designs, and saved snapshot versions.",
};

export default function MyDesignsPage() {
  return <PersonalClosetWorkbench modeTitle="MY DESIGNS" />;
}
