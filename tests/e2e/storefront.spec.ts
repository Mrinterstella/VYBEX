import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/shop",
  "/products",
  "/customizer",
  "/review-order",
  "/cart",
  "/checkout",
  "/size-guide",
  "/how-it-works",
  "/faq",
  "/bulk-orders",
  "/about",
  "/contact",
  "/track-order",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/shipping-policy",
];

test.describe("VYBEX public storefront & customizer routes", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route} with HTTP 200`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("body")).toBeVisible();
    });
  }

  test("health endpoint responds OK", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test("customizer supports front/back switching and garment controls", async ({ page }) => {
    await page.goto("/customizer");
    await expect(page.getByText("VYBEX 3D Design Studio")).toBeVisible();
    await expect(page.getByRole("button", { name: "1", exact: true })).toHaveCount(0);
    await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveValue("1");
    const whiteGarment = page.getByRole("button", { name: "Pure White", exact: true });
    await whiteGarment.click();
    await expect(whiteGarment).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Back (180°)", exact: true }).click();
    await expect(page.getByRole("button", { name: "Back (180°)", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "R Sleeve (+90°)", exact: true }).click();
    await expect(page.getByText(/Print Quality Check \(Right Sleeve\)/i)).toBeVisible();
    await page.getByRole("button", { name: "L Sleeve (-90°)", exact: true }).click();
    await expect(page.getByText(/Print Quality Check \(Left Sleeve\)/i)).toBeVisible();
  });
});
