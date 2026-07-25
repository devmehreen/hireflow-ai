import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test("displays HireFlow AI branding", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("text=HireFlow AI").first()).toBeVisible();
  });

  test("has link to register", async ({ page }) => {
    await page.goto("/");
    const registerLink = page.locator('a[href="/register"]').first();
    await expect(registerLink).toBeVisible();
  });

  test("has link to login", async ({ page }) => {
    await page.goto("/");
    const loginLink = page.locator('a[href="/login"]').first();
    await expect(loginLink).toBeVisible();
  });
});

test.describe("Authentication", () => {
  test("login page renders form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test("register page renders form", async ({ page }) => {
    await page.goto("/register");
    await expect(page.locator('input[name="firstName"], input[placeholder*="First"]')).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("redirects unauthenticated users from dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/);
    expect(page.url()).toContain("/login");
  });
});

test.describe("Auth Pages Navigation", () => {
  test("login page links to register", async ({ page }) => {
    await page.goto("/login");
    const link = page.locator('a[href="/register"]');
    await expect(link).toBeVisible();
  });

  test("register page links to login", async ({ page }) => {
    await page.goto("/register");
    const link = page.locator('a[href="/login"]');
    await expect(link).toBeVisible();
  });

  test("forgot password page renders", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
