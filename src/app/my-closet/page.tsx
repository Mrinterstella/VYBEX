import type { Metadata } from "next";
import { PersonalClosetWorkbench } from "@/components/closet/PersonalClosetWorkbench";

export const metadata: Metadata = {
  title: "My Wardrobe | VYBEX Saved Designs",
  description:
    "View, open, edit, duplicate, share, and reorder your saved and hearted VYBEX designs.",
};

export default async function MyClosetPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const params = (await searchParams) ?? {};
  const initialTab =
    params.tab === "liked"
      ? "FAVORITES"
      : params.tab === "saved"
        ? "ALL"
        : "ALL";

  return (
    <PersonalClosetWorkbench
      modeTitle="My Wardrobe"
      initialCategory={initialTab}
      minimalHeader
    />
  );
}
