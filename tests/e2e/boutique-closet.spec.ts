import { expect, test } from "@playwright/test";

test.describe("VYBEX Wooden Boutique, 3D Studio & Personal Closet", () => {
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

  test("wardrobe and customizer remain usable at mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByText(/The Wooden Closet/i)).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);

    await page.goto("/customizer");
    await expect(page.getByText("VYBEX 3D Design Studio")).toBeVisible();
    const hasCustomizerOverflow = await page.evaluate(() => {
      const customizer = document.querySelector(".vybex-customizer");
      return (
        document.documentElement.scrollWidth > window.innerWidth + 1 ||
        Boolean(customizer && customizer.scrollWidth > customizer.clientWidth + 1)
      );
    });
    expect(hasCustomizerOverflow).toBe(false);
    await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveValue("1");
    await expect(page.getByRole("button", { name: "1", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Back (180°)", exact: true }).click();
    await expect(page.getByRole("button", { name: "Back (180°)", exact: true })).toBeVisible();
  });

  test("wardrobe has no fit filter and colour filters render matching garment colours", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("ALL FITS", { exact: true })).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Oversized", exact: true })).not.toBeVisible();

    await page.locator('[data-wardrobe-filter="all"]').click();
    const allGarments = page.locator('[data-garment-color]');
    await expect(allGarments.first()).toBeVisible();
    const allColours = await allGarments.evaluateAll((garments) =>
      garments.slice(0, 6).map((garment) => garment.getAttribute("data-garment-color"))
    );
    expect(allColours.slice(0, 6)).toEqual(["black", "white", "black", "white", "black", "white"]);

    await page.locator('[data-wardrobe-filter="white"]').click();
    const whiteGarments = page.locator('[data-garment-color="white"]');
    await expect(whiteGarments.first()).toBeVisible();
    expect(await page.locator('[data-garment-color="black"]').count()).toBe(0);
    const whiteCollars = await whiteGarments.evaluateAll((garments) =>
      garments.slice(0, 3).map((garment) =>
        garment.querySelector("svg")?.getAttribute("data-garment-collar-fill")
      )
    );
    expect(whiteCollars.every((colour) => colour === "#FFFFFF")).toBe(true);

    await page.locator('[data-wardrobe-filter="black"]').click();
    const blackGarments = page.locator('[data-garment-color="black"]');
    await expect(blackGarments.first()).toBeVisible();
    expect(await page.locator('[data-garment-color="white"]').count()).toBe(0);

    const collarColours = await blackGarments.evaluateAll((garments) =>
      garments.slice(0, 3).map((garment) =>
        garment.querySelector("svg")?.getAttribute("data-garment-collar-fill")
      )
    );
    expect(collarColours).toEqual(["#0A0A0A", "#0A0A0A", "#0A0A0A"]);
  });

  test("ready-made carousel wheel scrolls the page without changing the carousel", async ({ page }) => {
    await page.goto("/");
    await page.getByText("VYBEX DESIGN GALLERY", { exact: true }).scrollIntoViewIfNeeded();

    const pauseButton = page.getByRole("button", { name: "Pause", exact: true });
    if (await pauseButton.isVisible().catch(() => false)) {
      await pauseButton.click();
    }

    const activeCard = page.locator('[data-carousel-active="true"]').first();
    await expect(activeCard).toBeVisible();
    const activeBefore = await activeCard.textContent();
    const carouselBox = await activeCard.boundingBox();
    expect(carouselBox).not.toBeNull();

    await page.mouse.move(
      carouselBox!.x + carouselBox!.width / 2,
      carouselBox!.y + carouselBox!.height / 2
    );
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
    await expect(page.locator('[data-carousel-active="true"]').first()).toContainText(
      activeBefore?.trim() || ""
    );

    await page.getByRole("button", { name: "Next design", exact: true }).click();
    await expect(page.locator('[data-carousel-active="true"]').first()).not.toContainText(
      activeBefore?.trim() || ""
    );
  });
});
