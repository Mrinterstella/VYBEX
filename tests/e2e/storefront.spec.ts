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
    await expect(page.getByText("Interactive T-Shirt Customizer")).toBeVisible();
    await page.getByRole("button", { name: /back view/i }).click();
    await expect(page.getByText(/BACK ZONE/i)).toBeVisible();
  });
});
