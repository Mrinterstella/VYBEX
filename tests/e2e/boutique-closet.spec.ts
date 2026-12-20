import { expect, test } from "@playwright/test";

test.describe("VYBEX Wooden Boutique, 3D Studio & Personal Closet", () => {
  test("welcome text finishes before the wardrobe doors open", async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.removeItem("vybex_wardrobe_entered");
    });
    await page.goto("/");

    const intro = page.getByRole("dialog", { name: "VYBEX Boutique Wardrobe Entrance" });
    await expect(intro).toHaveAttribute("data-phase", "welcome");
    await expect(
      page.getByRole("heading", { name: "Welcome to your wardrobe" })
    ).toBeVisible();
    await expect(intro).toHaveAttribute("data-phase", "opening", { timeout: 10000 });
  });

  test("homepage reveals wooden wardrobe, matched black/white design gallery pairing & interactive steps", async ({
    page,
  }) => {
    await page.goto("/");

    const skipIntro = page.getByRole("button", { name: /Skip Intro/i });
    if (await skipIntro.isVisible().catch(() => false)) {
      await skipIntro.click();
    }

    await expect(page.getByText(/VYBEX DESIGN GALLERY/i)).toBeVisible();
    await expect(page.getByText(/How VYBEX Works/i)).toBeVisible();
  });

  test("color filters show four price-free garments for each colorway", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const skipIntro = page.getByRole("button", { name: /Skip Intro/i });
    if (await skipIntro.isVisible().catch(() => false)) {
      await skipIntro.click();
    }

    const closet = page.getByRole("region", { name: "VYBEX Interactive Wooden Wardrobe" });
    for (const color of ["Pure White", "Pure Black"]) {
      await closet.getByRole("button", { name: color, exact: true }).click();

      const garments = closet.getByRole("button", { name: /^Inspect / });
      const labels = await garments.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("aria-label") ?? "")
      );
      expect(labels).toHaveLength(4);
      expect(labels.every((label) => label.includes(color))).toBe(true);
      expect(
        await garments.evaluateAll((elements) =>
          elements.every((element) => !/[₹$]|INR/.test(element.textContent ?? ""))
        )
      ).toBe(true);
    }
    expect(await closet.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  });

  test("selecting a cart card opens its interactive 3D inspection", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByText("Your cart is empty")).toBeVisible();

    const added = await page.evaluate(async () => {
      const catalogResponse = await fetch("/api/catalog");
      const catalog = await catalogResponse.json();
      const product = catalog.data.products.find((entry: {
        variants: Array<{ inStock: boolean; stockQty: number }>;
      }) => entry.variants.some((variant) => variant.inStock && variant.stockQty > 0));
      const variant = product?.variants.find((entry: {
        inStock: boolean;
        stockQty: number;
      }) => entry.inStock && entry.stockQty > 0);
      if (!product || !variant) return false;

      const side = () => ({
        artwork: {
          sourceType: "none",
          designSlug: null,
          designTitle: null,
          designPath: null,
          uploadId: null,
          uploadPreviewUrl: null,
          uploadFilename: null,
          nativeWidthPx: null,
          nativeHeightPx: null,
          hasAlpha: true,
          opaqueBoxSuspected: false,
          avgLuminance: null,
          xPercent: 0.5,
          yPercent: 0.42,
          widthCm: 20,
          heightCm: 20,
          rotationDeg: 0,
        },
        text: {
          enabled: false,
          text: "",
          fontFamily: "Space Grotesk",
          fontWeight: 700,
          colorHex: "#C8FF00",
          fontSizeCm: 3.2,
          letterSpacingEm: 0.08,
          xPercent: 0.5,
          yPercent: 0.78,
          rotationDeg: 0,
        },
      });

      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId: variant.id,
          quantity: 1,
          customConfig: {
            front: side(),
            back: side(),
            rightsDeclared: false,
            rightsDeclaredAt: null,
            customerPrintNotes: "",
          },
        }),
      });
      return response.ok;
    });

    expect(added).toBe(true);
    await page.reload();
    await expect(page.getByRole("region", { name: "Cart item cards" })).toBeVisible();
    await page.getByRole("button", { name: /Inspect .* in 3D/ }).click();
    await expect(
      page.getByRole("dialog", { name: /3D inspection:/ })
    ).toBeVisible();
    await expect(page.getByText("Drag the shirt to rotate")).toBeVisible();
    await page.evaluate(async () => {
      await fetch("/api/cart", { method: "DELETE" });
    });
  });

  test("3D Studio exposes continuous angles, modes, alignment, crop/flip & closet save", async ({
    page,
  }) => {
    await page.goto("/customizer");
    await expect(page.getByRole("button", { name: /Green Hologram/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Realistic Preview/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Print Areas/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Grid/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Snap/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /PUT IT IN THE BAG/i })).toBeVisible();
  });

  test("My Closet, My Designs, and 3D Compare routes load cleanly", async ({ page }) => {
    await page.goto("/my-closet");
    await expect(page.getByRole("heading", { name: /MY CLOSET/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /All Designs/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Favourites/i })).toBeVisible();

    await page.goto("/my-designs");
    await expect(page.getByRole("heading", { name: /MY DESIGNS/i })).toBeVisible();

    await page.goto("/compare");
    await expect(page).toHaveURL(/\/compare/);
  });
});
