import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Review Order",
  description:
    "Review your customized T-shirt artwork, print specifications, and order confirmation details before submitting.",
};

export default function ReviewOrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
