import { requireAdminSession } from "@/lib/auth";
import { AI_ALLOWED_ADMIN_ROLES, hasCustomerSupportAccess } from "@/lib/admin-ai";
import { getAiProviderStatus } from "@/lib/admin-ai-provider";
import { getAiSuggestedQuestions } from "@/lib/admin-ai-store";
import { handleApiError, jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await requireAdminSession([...AI_ALLOWED_ADMIN_ROLES]);
    const [provider, suggestions] = await Promise.all([
      Promise.resolve(getAiProviderStatus()),
      getAiSuggestedQuestions(admin.role),
    ]);

    return jsonOk({
      provider,
      role: admin.role,
      capabilities: {
        orders: true,
        production: true,
        inventory: true,
        quotes: true,
        analytics: true,
        customers: hasCustomerSupportAccess(admin.role),
        support: hasCustomerSupportAccess(admin.role),
        writeMode: "CONFIRMATION_REQUIRED",
        blockedOperations: [
          "Approve payments or mark orders PAID",
          "Delete orders, customers, products, or database records",
          "Modify admin roles or permissions",
          "Execute arbitrary SQL or shell commands",
          "Directly alter stock quantities without ledger workflow",
        ],
      },
      suggestions,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/ai/status");
  }
}
