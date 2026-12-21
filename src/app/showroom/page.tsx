import type { Metadata } from "next";
import { HomeHero3D } from "@/components/home/HomeHero3D";
import { Showroom3DSection } from "@/components/home/Showroom3DSection";
import { ScrollReveal } from "@/components/motion/ScrollReveal";

export const metadata: Metadata = {
  title: "3D Showroom — VYBEX Studio",
  description:
    "Explore the VYBEX interactive 3D studio hero showcase and inspect garment silhouettes from every angle.",
};

export default function ShowroomPage() {
  return (
    <div className="bg-[#F1F8F7] text-[#0F2F34] min-h-screen">
      <HomeHero3D />
      <ScrollReveal>
        <Showroom3DSection />
      </ScrollReveal>
    </div>
  );
}
