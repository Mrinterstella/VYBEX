import { requireAdminSession } from "@/lib/auth";
import { handleApiError, jsonOk } from "@/lib/http";
import {
  PROTECTED_DESIGN_INVARIANTS,
  STUDIO_ALLOWED_FONTS,
  STUDIO_PAGE_KEYS,
  STUDIO_SECTION_TEMPLATES,
  buildDefaultWebsiteStudioConfig,
} from "@/lib/website-studio";
import {
  getDraftWebsiteConfig,
  getPublishedStudioVersions,
  getPublishedWebsiteConfig,
  listStudioAssets,
} from "@/lib/website-studio-store";

export async function GET() {
  try {
    const session = await requireAdminSession(["SUPER_ADMIN", "ADMIN"]);
    const [draft, published, versions, assets] = await Promise.all([
      getDraftWebsiteConfig(),
      getPublishedWebsiteConfig(),
      getPublishedStudioVersions(),
      listStudioAssets(),
    ]);

    return jsonOk({
      draft,
      published,
      versions: versions.map((v) => ({
        id: v.id,
        version: v.version,
        note: v.note,
        publishedByEmail: v.publishedByEmail,
        publishedAt: v.publishedAt,
      })),
      assets,
      defaults: buildDefaultWebsiteStudioConfig(),
      protectedInvariants: PROTECTED_DESIGN_INVARIANTS,
      allowedFonts: STUDIO_ALLOWED_FONTS,
      pageKeys: STUDIO_PAGE_KEYS,
      templates: STUDIO_SECTION_TEMPLATES,
      role: session.role,
      canPublish: session.role === "SUPER_ADMIN" || session.role === "ADMIN",
    });
  } catch (err) {
    return handleApiError(err, "admin_website_studio_get");
  }
}
