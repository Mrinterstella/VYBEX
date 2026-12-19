import { getPublicCatalog } from "@/lib/catalog";
import { jsonOk, handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const catalog = await getPublicCatalog();
    const response = jsonOk(catalog);
    response.headers.set(
      "Cache-Control",
      "public, max-age=60, stale-while-revalidate=300"
    );
    return response;
  } catch (err) {
    return handleApiError(err, "GET /api/catalog");
  }
}
