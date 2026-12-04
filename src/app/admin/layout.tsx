import type { Metadata } from "next";
import { getAdminSession } from "@/lib/auth";
import AdminChrome from "./AdminChrome";

export const metadata: Metadata = {
  title: "VYBEX Admin",
  robots: "noindex, nofollow",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  return <AdminChrome session={session}>{children}</AdminChrome>;
}
