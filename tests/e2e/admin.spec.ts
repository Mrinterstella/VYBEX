import { expect, test } from "@playwright/test";

test.describe("VYBEX admin security & authentication", () => {
  test("redirects unauthenticated /admin/orders access to /admin/login", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("rejects unauthenticated requests to protected admin APIs", async ({ request }) => {
    const ordersRes = await request.get("/api/admin/orders");
    expect(ordersRes.status()).toBe(401);

    const settingsRes = await request.get("/api/admin/settings");
    expect(settingsRes.status()).toBe(401);

    const filesRes = await request.get("/api/admin/files/upload/nonexistent");
    expect(filesRes.status()).toBe(401);
  });

  test("shows error message on invalid admin credentials", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("wrong@vybex.example");
    await page.getByLabel("Password").fill("wrongpassword123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.locator("form")).toContainText(/invalid|failed|error/i);
  });
});
