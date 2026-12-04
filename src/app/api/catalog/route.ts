import { getPublicCatalog } from "@/lib/catalog";
import { jsonOk, handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const catalog = await getPublicCatalog();
    return jsonOk(catalog);
  } catch (err) {
    return handleApiError(err, "GET /api/catalog");
  }
}
