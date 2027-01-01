import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminAiAgentClient } from "@/components/admin/ai/AdminAiAgentClient";

export const dynamic = "force-dynamic";

export default async function AdminAiAgentPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return <AdminAiAgentClient />;
}
