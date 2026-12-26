import { test, expect } from "@playwright/test";

const publicRoutes = [
  {
    label: "Matches",
    path: "/matches",
    heading: "Matches",
    search: "Search matches",
  },
  {
    label: "Tournaments",
    path: "/tournaments",
    heading: "Tournaments",
    search: "Search tournaments",
  },
  {
    label: "Teams",
    path: "/teams",
    heading: "Teams",
    search: "Search teams",
  },
  {
    label: "Players",
    path: "/players",
    heading: "Players",
    search: "Search players",
  },
];

test.describe("Public Website Navigation", () => {
  for (const route of publicRoutes) {
    test(`navigates to ${route.label} page`, async ({
      page,
    }) => {
      await page.goto("/");

      const navigation = page.getByRole(
        "navigation",
        {
          name: "Main navigation",
        }
      );

      const link = navigation.getByRole(
        "link",
        {
          name: route.label,
          exact: true,
        }
      );

      await link.click();

      await expect(page).toHaveURL(
        route.path
      );

      await expect(
        page.getByRole("heading", {
          name: route.heading,
          level: 1,
          exact: true,
        })
      ).toBeVisible();

      await expect(
        page.getByRole("searchbox", {
          name: route.search,
          exact: true,
        })
      ).toBeVisible();

      await expect(link).toHaveAttribute(
        "aria-current",
        "page"
      );
    });
  }

  test("navigates back to the public dashboard", async ({
    page,
  }) => {
    await page.goto("/matches");

    const navigation = page.getByRole(
      "navigation",
      {
        name: "Main navigation",
      }
    );

    const homeLink = navigation.getByRole(
      "link",
      {
        name: "Home",
        exact: true,
      }
    );

    await homeLink.click();

    await expect(page).toHaveURL("/");

    await expect(
      page.getByRole("heading", {
        name: "Cricket Dashboard",
        level: 1,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Active Tournaments",
        level: 2,
      })
    ).toBeVisible();

    await expect(homeLink).toHaveAttribute(
      "aria-current",
      "page"
    );
  });
});