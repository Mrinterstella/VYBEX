import type { Metadata } from "next";
import { getCustomerSession } from "@/lib/customer-auth";
import { CustomerAccountClient } from "@/components/account/CustomerAccountClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account | VYBEX",
  description:
    "Manage your VYBEX profile, circular member avatar, order history, saved 3D designs, verified product reviews, and support requests.",
};

export default async function AccountPage() {
  const session = await getCustomerSession();
  return <CustomerAccountClient initialAuthenticated={Boolean(session)} />;
}
