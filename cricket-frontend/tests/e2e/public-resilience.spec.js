import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

const isDashboardRequest = (url) =>
  url.pathname === "/api/dashboard";

async function simulateDashboardFailure(route) {
  await route.fulfill({
    status: 503,

    contentType: "application/json",

    body: JSON.stringify({
      success: false,
      message: "Simulated service unavailable",
    }),
  });
}

async function verifyNoHorizontalOverflow(page) {
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        return (
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
        );
      });
    })
    .toBeLessThanOrEqual(1);
}

test.describe("Public Website Resilience", () => {
  test("public pages fit a mobile viewport without horizontal overflow", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const teamA = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Mobile Warriors",
        shortName: "MW",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Mobile Titans",
        shortName: "MT",
      }
    );

    await createTestPlayer(
      request,
      teamA._id,
      {
        name: "Mobile Test Player",
        role: "BATSMAN",
      }
    );

    await createTestMatch(
      request,
      {
        tournamentId: tournament._id,
        teamAId: teamA._id,
        teamBId: teamB._id,
        matchDate: tournament.startDate,
      }
    );

    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: "Active Tournaments",
        level: 2,
      })
    ).toBeVisible();

    await verifyNoHorizontalOverflow(page);

    const routes = [
      {
        label: "Matches",
        path: "/matches",
        search: "Search matches",
      },
      {
        label: "Tournaments",
        path: "/tournaments",
        search: "Search tournaments",
      },
      {
        label: "Teams",
        path: "/teams",
        search: "Search teams",
      },
      {
        label: "Players",
        path: "/players",
        search: "Search players",
      },
    ];

    for (const route of routes) {
      await page
        .getByRole("navigation", {
          name: "Main navigation",
        })
        .getByRole("link", {
          name: route.label,
          exact: true,
        })
        .click();

      await expect(page).toHaveURL(
        route.path
      );

      await expect(
        page.getByRole("searchbox", {
          name: route.search,
        })
      ).toBeVisible();

      await verifyNoHorizontalOverflow(page);
    }
  });

  test("dashboard fits a desktop viewport", async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 1440,
      height: 900,
    });

    await page.goto("/");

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

    await expect(
      page.getByRole("navigation", {
        name: "Main navigation",
      })
    ).toBeVisible();

    await verifyNoHorizontalOverflow(page);
  });

  test("recovers from an initial dashboard API failure", async ({
    page,
  }) => {
    await page.route(
      isDashboardRequest,
      simulateDashboardFailure
    );

    await page.goto("/");

    const alert = page.getByRole("alert");

    await expect(alert).toBeVisible();

    await expect(alert).toContainText(
      "Something went wrong"
    );

    await expect(alert).toContainText(
      "Simulated service unavailable"
    );

    await page.unroute(
      isDashboardRequest,
      simulateDashboardFailure
    );

    await page
      .getByRole("button", {
        name: "Try Again",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Active Tournaments",
        level: 2,
      })
    ).toBeVisible();

    await expect(alert).not.toBeVisible();

    await expect(
      page.getByText(/Last updated:/)
    ).toBeVisible();
  });

  test("preserves previous dashboard data during refresh failure", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request, {
        startDate: new Date().toISOString(),
      });

    await page.goto("/");

    const tournamentHeading = page.getByRole(
      "heading",
      {
        name: tournament.name,
        exact: true,
      }
    );

    await expect(
      tournamentHeading
    ).toBeVisible();

    await page.route(
      isDashboardRequest,
      simulateDashboardFailure
    );

    await page
      .getByRole("button", {
        name: "Refresh",
        exact: true,
      })
      .click();

    await expect(
      page.getByText("Updates delayed", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByText(
        /Showing previously retrieved data/
      )
    ).toBeVisible();

    await expect(
      tournamentHeading
    ).toBeVisible();

    await page.unroute(
      isDashboardRequest,
      simulateDashboardFailure
    );

    await page
      .getByRole("button", {
        name: "Refresh",
        exact: true,
      })
      .click();

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByText(
        /Showing previously retrieved data/
      )
    ).not.toBeVisible();

    await expect(
      tournamentHeading
    ).toBeVisible();
  });
});