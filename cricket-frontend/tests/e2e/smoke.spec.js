import { test, expect } from "@playwright/test";

test.describe("Application Smoke Tests", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(
      (url) =>
        url.pathname === "/api" ||
        url.pathname.startsWith("/api/"),
      (route) => route.abort()
    );
  });

  test("application has the correct page title", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(
      "Cricket Management System"
    );
  });

  test("unknown route displays the 404 page", async ({ page }) => {
    await page.goto("/invalid-test-route");

    await expect(
      page.getByRole("heading", {
        name: "404",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Page Not Found",
      })
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: "Back to Home",
      })
    ).toHaveAttribute("href", "/");
  });
});