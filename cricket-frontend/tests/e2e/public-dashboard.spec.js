import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestMatch,
} from "./helpers/testData.js";

function dashboardDates() {
  const now = Date.now();

  return {
    startDate: new Date(now).toISOString(),

    endDate: new Date(
      now + 2 * 24 * 60 * 60 * 1000
    ).toISOString(),
  };
}

test.describe("Public Dashboard", () => {
  test("renders all dashboard sections", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: "Cricket Dashboard",
        level: 1,
      })
    ).toBeVisible();

    const sections = [
      "Live Matches",
      "Upcoming Matches",
      "Recent Results",
      "Active Tournaments",
    ];

    for (const section of sections) {
      await expect(
        page.getByRole("heading", {
          name: section,
          level: 2,
          exact: true,
        })
      ).toBeVisible();
    }

    await expect(
      page.getByRole("button", {
        name: "Refresh",
        exact: true,
      })
    ).toBeEnabled();

    await expect(
      page.getByText(/Last updated:/)
    ).toBeVisible();
  });

  test("displays upcoming match and active tournament cards", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(
        request,
        dashboardDates()
      );

    const teamA = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Dashboard Warriors",
        shortName: "DW",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Dashboard Titans",
        shortName: "DT",
      }
    );

    const match = await createTestMatch(
      request,
      {
        tournamentId: tournament._id,
        teamAId: teamA._id,
        teamBId: teamB._id,

        matchDate: new Date(
          Date.now() + 60 * 60 * 1000
        ).toISOString(),
      }
    );

    await page.goto("/");

    const upcomingSection = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", {
          name: "Upcoming Matches",
          exact: true,
        }),
      });

    const matchCard = upcomingSection
      .locator(".match-card")
      .filter({
        hasText: tournament.name,
      });

    await expect(matchCard).toBeVisible();

    await expect(
      matchCard.getByText(teamA.name, {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      matchCard.getByText(teamB.name, {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      matchCard.getByText("Scheduled", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      matchCard.getByRole("link", {
        name: "Match Details",
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/matches/${match._id}`
    );

    const tournamentCard = page
      .locator(".tournament-card")
      .filter({
        has: page.getByRole("heading", {
          name: tournament.name,
          exact: true,
        }),
      });

    await expect(tournamentCard).toBeVisible();

    await expect(
      tournamentCard.getByText(
        "Custom · 2 overs",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      tournamentCard.getByText(
        "Scheduled: 1",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      tournamentCard.getByRole("link", {
        name: `View details for ${tournament.name}`,
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/tournaments/${tournament._id}`
    );
  });

  test("refreshes dashboard and displays newly created tournament", async ({
    page,
    request,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: "Active Tournaments",
        level: 2,
      })
    ).toBeVisible();

    const tournament =
      await createTestTournament(
        request,
        dashboardDates()
      );

    const refreshButton = page.getByRole(
      "button",
      {
        name: "Refresh",
        exact: true,
      }
    );

    await expect(refreshButton).toBeEnabled();

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            "/api/dashboard" &&
          response.request().method() === "GET" &&
          response.ok()
      ),

      refreshButton.click(),
    ]);

    expect(response.ok()).toBeTruthy();

    await expect(
      page.getByRole("heading", {
        name: tournament.name,
        exact: true,
      })
    ).toBeVisible();
  });
});