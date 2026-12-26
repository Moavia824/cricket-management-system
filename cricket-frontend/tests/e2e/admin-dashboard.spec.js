import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

const managementRoutes = [
  {
    label: "Tournaments",
    path: "/admin/tournaments",
    heading: "Manage Tournaments",
    search: "Search tournaments",
  },
  {
    label: "Teams",
    path: "/admin/teams",
    heading: "Manage Teams",
    search: "Search teams",
  },
  {
    label: "Players",
    path: "/admin/players",
    heading: "Manage Players",
    search: "Search players",
  },
  {
    label: "Matches",
    path: "/admin/matches",
    heading: "Manage Matches",
    search: "Search matches",
  },
];

async function getResourceCounts(request) {
  const resources = [
    "tournaments",
    "teams",
    "players",
    "matches",
  ];

  const entries = await Promise.all(
    resources.map(async (resource) => {
      const response = await request.get(
        `/api/${resource}`
      );

      expect(response.ok()).toBeTruthy();

      const body = await response.json();

      expect(body.success).toBe(true);

      return [resource, body.count];
    })
  );

  return Object.fromEntries(entries);
}

test.describe("Admin Dashboard and Navigation", () => {
  test("displays correct resource statistics and recent matches", async ({
    page,
    request,
  }) => {
    const initialCounts =
      await getResourceCounts(request);

    const tournament =
      await createTestTournament(request);

    const teamA = await createTestTeam(
      request,
      tournament._id,
      {
        name: `${tournament.name} Warriors`,
        shortName: "AW",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournament._id,
      {
        name: `${tournament.name} Titans`,
        shortName: "AT",
      }
    );

    await createTestPlayer(
      request,
      teamA._id,
      {
        name: "Admin Test Player",
        role: "BATSMAN",
      }
    );

    const match = await createTestMatch(
      request,
      {
        tournamentId: tournament._id,
        teamAId: teamA._id,
        teamBId: teamB._id,
        matchDate: tournament.startDate,
      }
    );

    await page.goto("/admin");

    await expect(
      page.getByRole("heading", {
        name: "Admin Dashboard",
        level: 1,
      })
    ).toBeVisible();

    const expectedStatistics = [
      {
        label: "Total Tournaments",
        value: initialCounts.tournaments + 1,
      },
      {
        label: "Total Teams",
        value: initialCounts.teams + 2,
      },
      {
        label: "Total Players",
        value: initialCounts.players + 1,
      },
      {
        label: "Total Matches",
        value: initialCounts.matches + 1,
      },
    ];

    for (const statistic of expectedStatistics) {
      const statCard = page
        .locator(".stat-card")
        .filter({
          has: page.getByText(
            statistic.label,
            { exact: true }
          ),
        });

      await expect(
        statCard.locator(".stat-card-value")
      ).toHaveText(
        String(statistic.value)
      );
    }

    for (const heading of [
      "Tournament Overview",
      "Match Overview",
      "Management",
      "Recently Added Matches",
    ]) {
      await expect(
        page.getByRole("heading", {
          name: heading,
          level: 2,
          exact: true,
        })
      ).toBeVisible();
    }

    const recentMatch = page
      .locator(".admin-recent-match")
      .filter({
        hasText:
          `${teamA.name} vs ${teamB.name}`,
      });

    await expect(recentMatch).toBeVisible();

    await expect(
      recentMatch.getByText("Scheduled", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      recentMatch.getByRole("link", {
        name: "View Match",
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/matches/${match._id}`
    );

    for (const route of managementRoutes) {
      await expect(
        page.getByRole("link", {
          name: route.heading,
          exact: true,
        })
      ).toHaveAttribute(
        "href",
        route.path
      );
    }
  });

  for (const route of managementRoutes) {
    test(`navigates to ${route.heading}`, async ({
      page,
    }) => {
      await page.goto("/admin");

      const navigation = page.getByRole(
        "navigation",
        {
          name: "Admin navigation",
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

  test("returns to public website from admin workspace", async ({
    page,
  }) => {
    await page.goto("/admin");

    await expect(
      page.getByText(
        "Local development workspace — authentication is not enabled.",
        { exact: true }
      )
    ).toBeVisible();

    await page
      .getByRole("link", {
        name: "Public Website",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL("/");

    await expect(
      page.getByRole("heading", {
        name: "Cricket Dashboard",
        level: 1,
      })
    ).toBeVisible();
  });
});