import { describe, expect, it } from "vitest";
import {
  customerLoginSchema,
  customerRegisterSchema,
  savedDesignPatchSchema,
  savedDesignUpsertSchema,
  studioLayerSchema,
  updateCartItemSchema,
} from "@/lib/validators";
import { buildConfigFromLayers, extractLayersFromConfig } from "@/lib/studio-layers";
import { createDefaultCustomConfig, type StudioLayerItem } from "@/lib/types";

describe("Studio layers, crop, flip, grouping & closet validators", () => {
  it("validates non-destructive crop, flip, and groupId on StudioLayerItem", () => {
    const valid = studioLayerSchema.safeParse({
      id: "lyr-1",
      name: "Emblem",
      kind: "design",
      surface: "front",
      xPercent: 0.5,
      yPercent: 0.44,
      widthCm: 18,
      heightCm: 18,
      rotationDeg: 15,
      visible: true,
      locked: false,
      flipX: true,
      flipY: false,
      groupId: "grp-alpha",
      crop: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
      src: "/designs/vybex-crest.svg",
    });
    expect(valid.success).toBe(true);

    const badCrop = studioLayerSchema.safeParse({
      id: "lyr-2",
      name: "Broken Crop",
      kind: "sticker",
      surface: "leftSleeve",
      xPercent: 0.5,
      yPercent: 0.5,
      widthCm: 8,
      heightCm: 8,
      rotationDeg: 0,
      visible: true,
      locked: false,
      crop: { x: 0.99, y: 0, w: 0.01, h: 1 },
    });
    expect(badCrop.success).toBe(false);
  });

  it("round-trips crop, flip, and group metadata across buildConfigFromLayers and extractLayersFromConfig", () => {
    const layers: StudioLayerItem[] = [
      {
        id: "front-art-1",
        name: "Core Monolith",
        kind: "design",
        surface: "front",
        xPercent: 0.5,
        yPercent: 0.44,
        widthCm: 20,
        heightCm: 20,
        rotationDeg: 0,
        visible: true,
        locked: false,
        flipX: true,
        flipY: true,
        groupId: "grp-hero",
        crop: { x: 0.15, y: 0.05, w: 0.7, h: 0.85 },
        src: "/designs/vybex-monolith.svg",
        designSlug: "vybex-monolith",
      },
      {
        id: "sleeve-txt-1",
        name: "Sleeve Tag",
        kind: "text",
        surface: "rightSleeve",
        xPercent: 0.5,
        yPercent: 0.5,
        widthCm: 10,
        heightCm: 3,
        rotationDeg: -5,
        visible: true,
        locked: false,
        text: "STUDIO",
        fontFamily: "Space Grotesk",
        fontWeight: 700,
        colorHex: "#FFFFFF",
        fontSizeCm: 2,
      },
    ];

    const config = buildConfigFromLayers(createDefaultCustomConfig(), layers);
    expect(config.front.layers?.[0]?.crop).toEqual({ x: 0.15, y: 0.05, w: 0.7, h: 0.85 });
    expect(config.front.layers?.[0]?.flipX).toBe(true);
    expect(config.rightSleeve?.layers?.[0]?.text).toBe("STUDIO");

    const extracted = extractLayersFromConfig(config);
    expect(extracted).toHaveLength(2);
    expect(extracted[0].groupId).toBe("grp-hero");
    expect(extracted[0].flipY).toBe(true);
  });

  it("validates customer auth & saved closet schemas", () => {
    expect(
      customerRegisterSchema.safeParse({
        name: "Maya Lin",
        email: "maya@vybex.test",
        password: "strongpassword1",
      }).success
    ).toBe(true);

    expect(
      customerLoginSchema.safeParse({
        email: "bad-email",
        password: "123",
      }).success
    ).toBe(false);

    expect(
      savedDesignUpsertSchema.safeParse({
        name: "Pure Black Crest v2",
        category: "COMPLETED",
        isFavorite: true,
        colorCode: "black",
        fitCode: "oversized",
        sizeCode: "L",
        customConfig: createDefaultCustomConfig(),
        createVersionLabel: "Back Emblem Update",
      }).success
    ).toBe(true);

    expect(
      savedDesignPatchSchema.safeParse({
        shareEnabled: true,
        restoreVersionId: "ver_123",
      }).success
    ).toBe(true);
  });

  it("supports both quantity updates and full custom artwork cart editing in updateCartItemSchema", () => {
    expect(
      updateCartItemSchema.safeParse({
        itemId: "ci_1",
        quantity: 3,
      }).success
    ).toBe(true);

    expect(
      updateCartItemSchema.safeParse({
        itemId: "ci_1",
        quantity: 1,
        variantId: "var_blk_over_l",
        customConfig: createDefaultCustomConfig(),
      }).success
    ).toBe(true);
  });
});
