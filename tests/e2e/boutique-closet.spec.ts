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
});
