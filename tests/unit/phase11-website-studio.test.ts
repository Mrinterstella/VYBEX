import { describe, it, expect, beforeEach } from "vitest";
import {
  PROTECTED_DESIGN_INVARIANTS,
  STUDIO_ALLOWED_FONTS,
  STUDIO_THEME_PRESETS,
  buildDefaultWebsiteStudioConfig,
  buildSafeDesignTokenVars,
  collectReferencedAssetIds,
  computeContrastRatio,
  evaluateContrastLevel,
  isForbiddenNavbarSignUpItem,
  isSafeStudioUrl,
  sanitizePlainText,
  websiteStudioConfigSchema,
} from "@/lib/website-studio";
import {
  WebsiteStudioError,
  deleteStudioAsset,
  getDraftWebsiteConfig,
  getPublishedStudioVersions,
  getPublishedWebsiteConfig,
  listStudioAssets,
  publishWebsiteStudioConfig,
  recordStudioAsset,
  restoreStudioVersionToDraft,
  saveWebsiteStudioDraft,
  updateStudioAssetMeta,
} from "@/lib/website-studio-store";
import {
  detectImageFormatFromMagicBytes,
  sanitizeSvgBuffer,
} from "@/lib/storage";

const ACTOR = { actorId: "admin_p11_test", actorEmail: "admin@vybex.test" };

describe("Phase 11 — Website Design Studio validation & security guards", () => {
  it("builds a valid default configuration matching VYBEX design invariants", () => {
    const cfg = buildDefaultWebsiteStudioConfig();
    const parsed = websiteStudioConfigSchema.safeParse(cfg);
    expect(parsed.success).toBe(true);
    expect(cfg.designSystem.lightPalette.bg).toBe("#FAF8F4");
    expect(cfg.designSystem.lightPalette.heading).toBe("#181512");
    expect(cfg.designSystem.darkPalette.bg).toBe("#0C0C10");
    expect(cfg.designSystem.darkPalette.accent).toBe("#D4B475");
    expect(PROTECTED_DESIGN_INVARIANTS.blackTeeStageBg).toBe("#FFFFED");
    expect(PROTECTED_DESIGN_INVARIANTS.whiteTeeStageBg).toBe("#0F1E3D");
    expect(PROTECTED_DESIGN_INVARIANTS.woodenClosetHeading).toBe("#FF0000");
    expect(PROTECTED_DESIGN_INVARIANTS.woodenClosetSelection).toBe("#3B82F6");
    expect(PROTECTED_DESIGN_INVARIANTS.starBorderPinkLocked).toBe(true);
    expect(PROTECTED_DESIGN_INVARIANTS.navbarSignUpForbidden).toBe(true);
    expect(PROTECTED_DESIGN_INVARIANTS.bulkMinimumTotalShirts).toBe(10);
    // Preserves all 12 FAQs by default
    expect(cfg.pages.faq.sections[0].data.items?.length).toBe(12);
  });

  it("blocks prohibited fonts (Inter, Geist, Space Grotesk)", () => {
    expect(STUDIO_ALLOWED_FONTS).not.toContain("Inter");
    expect(STUDIO_ALLOWED_FONTS).not.toContain("Geist");
    expect(STUDIO_ALLOWED_FONTS).not.toContain("Space Grotesk");

    const bad = buildDefaultWebsiteStudioConfig();
    (bad.designSystem as { headingFont: string }).headingFont = "Space Grotesk";
    expect(websiteStudioConfigSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects Sign Up / Register links inside the Navbar", () => {
    expect(isForbiddenNavbarSignUpItem("Sign Up", "/account")).toBe(true);
    expect(isForbiddenNavbarSignUpItem("Account", "/signup")).toBe(true);
    expect(isForbiddenNavbarSignUpItem("Create Account", "/join")).toBe(true);
    expect(isForbiddenNavbarSignUpItem("My Closet", "/my-closet")).toBe(false);

    const bad = buildDefaultWebsiteStudioConfig();
    bad.chrome.navLinks.push({
      id: "nav-bad",
      label: "Sign Up",
      href: "/register",
      visible: true,
    });
    const res = websiteStudioConfigSchema.safeParse(bad);
    expect(res.success).toBe(false);
  });

  it("rejects unsafe URL schemes and invalid hex colors", () => {
    expect(isSafeStudioUrl("/bulk-orders")).toBe(true);
    expect(isSafeStudioUrl("https://vybex.example/lookbook")).toBe(true);
    expect(isSafeStudioUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeStudioUrl("data:text/html,<script>x</script>")).toBe(false);
    expect(isSafeStudioUrl("//evil.example/x")).toBe(false);
    expect(isSafeStudioUrl("http://insecure.example")).toBe(false);

    const badUrl = buildDefaultWebsiteStudioConfig();
    badUrl.chrome.announcement.href = "javascript:alert(1)";
    expect(websiteStudioConfigSchema.safeParse(badUrl).success).toBe(false);

    const badHex = buildDefaultWebsiteStudioConfig();
    badHex.designSystem.lightPalette.bg = "red; background:url(x)";
    expect(websiteStudioConfigSchema.safeParse(badHex).success).toBe(false);
  });

  it("generates strictly allowlisted CSS custom properties and strips HTML chars", () => {
    const cfg = buildDefaultWebsiteStudioConfig();
    cfg.designSystem.lightPalette.bg = "not-a-color";
    const vars = buildSafeDesignTokenVars(cfg.designSystem, "light");
    expect(vars["--vx-bg"]).toBe("#FAF8F4");
    expect(Object.keys(vars).every((k) => /^--vx-[a-z-]+$/.test(k))).toBe(true);
    expect(Object.values(vars).every((v) => /^#[0-9A-F]{6}$/.test(v))).toBe(true);
    expect(sanitizePlainText("<script>alert(1)</script>Hello")).toBe(
      "scriptalert(1)/scriptHello"
    );
  });

  it("ensures all 6 curated Atelier presets meet WCAG 2.1 AA (>= 4.5:1) contrast on core pairs", () => {
    expect(STUDIO_THEME_PRESETS.length).toBe(6);
    for (const preset of STUDIO_THEME_PRESETS) {
      const p = preset.palette;
      const pairs: Array<[string, string, string]> = [
        ["heading/bg", p.heading, p.bg],
        ["text/bg", p.text, p.bg],
        ["muted/surface", p.muted, p.surface],
        ["heading/surfaceElevated", p.heading, p.surfaceElevated],
        ["accentInk/accent", p.accentInk, p.accent],
      ];
      for (const [name, fg, bg] of pairs) {
        const ratio = computeContrastRatio(fg, bg);
        expect(ratio, `${preset.id} ${name}`).not.toBeNull();
        expect(ratio as number, `${preset.id} ${name} (${ratio}:1)`).toBeGreaterThanOrEqual(4.5);
        expect(["AA", "AAA"]).toContain(evaluateContrastLevel(ratio));
      }
    }
  });

  it("validates magic bytes and strips dangerous SVG content", () => {
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectImageFormatFromMagicBytes(pngBuf)).toBe("png");
    expect(detectImageFormatFromMagicBytes(Buffer.from("plain text file"))).toBeNull();

    const evilSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>evil()</script><rect width="10" height="10"/></svg>'
    );
    expect(detectImageFormatFromMagicBytes(evilSvg)).toBe("svg");
    const cleaned = sanitizeSvgBuffer(evilSvg).toString("utf8");
    expect(cleaned).not.toContain("<script");
    expect(cleaned).not.toContain("onload=");
    expect(cleaned).toContain("<rect");
  });
});

describe("Phase 11 — Draft isolation, publishing, versioning & assets", () => {
  beforeEach(() => {
    // Tests append versioned AuditLog entries sequentially on the seeded test DB.
  });

  it("isolates unpublished drafts from public reads and enforces optimistic concurrency", async () => {
    const baselinePub = await getPublishedWebsiteConfig();
    const currentDraft = await getDraftWebsiteConfig();

    const edited = structuredClone(currentDraft.config);
    const marker = `Draft Headline ${Date.now()}`;
    edited.pages.about.sections[0].data.heading = marker;

    const saved = await saveWebsiteStudioDraft({
      rawConfig: edited,
      expectedRevision: currentDraft.revision,
      ...ACTOR,
    });
    expect(saved.hasUnpublishedChanges).toBe(true);
    expect(saved.revision).toBe(currentDraft.revision + 1);

    // Public read MUST NOT leak the draft headline
    const pubAfterDraft = await getPublishedWebsiteConfig();
    expect(pubAfterDraft.config.pages.about.sections[0].data.heading).not.toBe(marker);
    expect(pubAfterDraft.version).toBe(baselinePub.version);

    // Stale revision save MUST return 409 conflict
    await expect(
      saveWebsiteStudioDraft({
        rawConfig: edited,
        expectedRevision: currentDraft.revision,
        ...ACTOR,
      })
    ).rejects.toMatchObject({ status: 409 });

    // Publish requires explicit confirmation
    await expect(
      publishWebsiteStudioConfig({
        confirmPublish: false,
        note: "Should fail",
        ...ACTOR,
      })
    ).rejects.toBeInstanceOf(WebsiteStudioError);

    // Publish updates live config and creates an immutable version record
    const published = await publishWebsiteStudioConfig({
      confirmPublish: true,
      note: "Unit test release",
      ...ACTOR,
    });
    expect(published.version).toBeGreaterThan(baselinePub.version);
    const liveNow = await getPublishedWebsiteConfig();
    expect(liveNow.config.pages.about.sections[0].data.heading).toBe(marker);

    // Version history lists latest first and restores safely into Draft (not live)
    const versions = await getPublishedStudioVersions();
    expect(versions[0].id).toBe(published.id);

    const restored = await restoreStudioVersionToDraft({
      versionId: published.id,
      confirmRestore: true,
      ...ACTOR,
    });
    expect(restored.restoredFromVersion).toBe(published.version);
  });

  it("protects referenced Studio media assets from accidental deletion", async () => {
    const assetId = "wsa_0123456789abcdef";
    await recordStudioAsset(
      {
        id: assetId,
        filename: `${assetId}.png`,
        originalName: "lookbook.png",
        mimeType: "image/png",
        sizeBytes: 1234,
        width: 800,
        height: 600,
        altText: "Lookbook image",
        folder: "banners",
        focalPoint: "center",
        uploadedBy: ACTOR.actorEmail,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ACTOR.actorId,
      ACTOR.actorEmail
    );

    const list = await listStudioAssets();
    expect(list.some((a) => a.id === assetId)).toBe(true);

    const updated = await updateStudioAssetMeta({
      assetId,
      altText: "Updated alt text",
      focalPoint: "top",
      ...ACTOR,
    });
    expect(updated.altText).toBe("Updated alt text");
    expect(updated.focalPoint).toBe("top");

    // Reference asset in current draft
    const draft = await getDraftWebsiteConfig();
    const withRef = structuredClone(draft.config);
    withRef.pages.about.sections[0].data.assetId = assetId;
    expect(collectReferencedAssetIds(withRef).has(assetId)).toBe(true);

    await saveWebsiteStudioDraft({
      rawConfig: withRef,
      expectedRevision: draft.revision,
      ...ACTOR,
    });

    // Deleting referenced asset MUST fail with 409 unless forced
    await expect(
      deleteStudioAsset({
        assetId,
        ...ACTOR,
      })
    ).rejects.toMatchObject({ status: 409 });

    // Force delete succeeds cleanly
    const deleted = await deleteStudioAsset({
      assetId,
      force: true,
      ...ACTOR,
    });
    expect(deleted).toBe(true);
  });
});
