import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/customer-auth";
import { SupportCentreClient } from "@/components/support/SupportCentreClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Support Centre | VYBEX",
  description:
    "Get help with custom DTF orders, artwork preparation, bulk quotes, manual WhatsApp payment confirmation, and order tracking.",
};

export default async function SupportPage() {
  const [session, business] = await Promise.all([
    getCustomerSession(),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <SupportCentreClient
      initialAuthenticated={Boolean(session)}
      initialCustomer={session ? { name: session.name, email: session.email } : null}
      brandName={business?.brandName ?? "VYBEX"}
      supportEmail={business?.supportEmail ?? ""}
      whatsappNumber={business?.whatsappNumber ?? ""}
    />
  );
}
