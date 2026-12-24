import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Track Order",
  description:
    "Check the real-time printing and dispatch status of your VYBEX streetwear order.",
};

export default function TrackOrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
