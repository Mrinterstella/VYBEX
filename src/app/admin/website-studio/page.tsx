import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { WebsiteStudioClient } from "@/components/admin/website-studio/WebsiteStudioClient";

export const dynamic = "force-dynamic";

export default async function AdminWebsiteStudioPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  if (session.role !== "SUPER_ADMIN" && session.role !== "ADMIN") {
    return (
      <div className="p-8 max-w-2xl space-y-4">
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted">
          Access Restricted
        </div>
        <h1 className="font-display text-3xl font-bold text-vx-heading">
          Website Design Studio
        </h1>
        <p className="text-sm text-vx-muted leading-relaxed">
          Only administrators with the <strong className="text-vx-text">ADMIN</strong> or{" "}
          <strong className="text-vx-text">SUPER ADMIN</strong> role may edit design
          tokens, page sections, media assets, or publish live storefront updates.
        </p>
      </div>
    );
  }

  return <WebsiteStudioClient adminEmail={session.email} adminRole={session.role} />;
}
