import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestMatch,
} from "./helpers/testData.js";

async function createTournamentFixture(request) {
  const tournament =
    await createTestTournament(request);

  const teamA = await createTestTeam(
    request,
    tournament._id,
    {
      name: "League Warriors",
      shortName: "LW",
    }
  );

  const teamB = await createTestTeam(
    request,
    tournament._id,
    {
      name: "League Titans",
      shortName: "LT",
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

  return {
    tournament,
    teamA,
    teamB,
    match,
  };
}

function getTournamentCard(page, tournamentName) {
  return page
    .locator(".tournament-card")
    .filter({
      has: page.getByRole("heading", {
        name: tournamentName,
        exact: true,
      }),
    });
}

function getStandingRow(page, teamName) {
  return page
    .getByRole("table", {
      name: "Tournament points table",
    })
    .getByRole("row")
    .filter({
      has: page.getByRole("link", {
        name: teamName,
        exact: true,
      }),
    });
}

test.describe("Public Tournament Directory", () => {
  test("searches tournaments by name and format", async ({
    page,
    request,
  }) => {
    const custom =
      await createTestTournament(request);

    const t20 =
      await createTestTournament(
        request,
        {
          format: "T20",
          overs: 20,
        }
      );

    await page.goto("/tournaments");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search tournaments",
      }
    );

    await expect(
      getTournamentCard(page, custom.name)
    ).toBeVisible();

    await expect(
      getTournamentCard(page, t20.name)
    ).toBeVisible();

    await search.fill(custom.name.toLowerCase());

    await expect(
      getTournamentCard(page, custom.name)
    ).toBeVisible();

    await expect(
      getTournamentCard(page, t20.name)
    ).not.toBeVisible();

    await search.fill("T20");

    await expect(
      getTournamentCard(page, t20.name)
    ).toBeVisible();

    await expect(
      getTournamentCard(page, custom.name)
    ).not.toBeVisible();
  });

  test("filters tournament status and resets search", async ({
    page,
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    await page.goto("/tournaments");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search tournaments",
      }
    );

    await search.fill(tournament.name);

    const upcoming = page.getByRole(
      "button",
      {
        name: "Upcoming",
        exact: true,
      }
    );

    await upcoming.click();

    await expect(upcoming).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      getTournamentCard(
        page,
        tournament.name
      )
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Completed",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "No tournaments found",
        exact: true,
      })
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Reset Filters",
      })
      .click();

    await expect(search).toHaveValue("");

    await expect(
      page.getByRole("button", {
        name: "All",
        exact: true,
      })
    ).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      getTournamentCard(
        page,
        tournament.name
      )
    ).toBeVisible();
  });

  test("opens tournament details and displays teams and fixtures", async ({
    page,
    request,
  }) => {
    const fixture =
      await createTournamentFixture(request);

    await page.goto("/tournaments");

    await page
      .getByRole("link", {
        name:
          `View details for ${fixture.tournament.name}`,
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      `/tournaments/${fixture.tournament._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: fixture.tournament.name,
        level: 1,
      })
    ).toBeVisible();

    const sections = [
      "Tournament Overview",
      "Registered Teams",
      "Points Table",
      "Tournament Leaderboards",
      "Live Matches",
      "Scheduled Fixtures",
      "Results",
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
      page.getByRole("link", {
        name: `View ${fixture.teamA.name}`,
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: `View ${fixture.teamB.name}`,
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.locator(
        `a[href="/matches/${fixture.match._id}"]`
      )
    ).toBeVisible();

    for (const team of [
      fixture.teamA,
      fixture.teamB,
    ]) {
      const row = getStandingRow(
        page,
        team.name
      );

      await expect(row).toBeVisible();

      const cells = row.getByRole("cell");

      await expect(cells.nth(1)).toHaveText("0");
      await expect(cells.nth(6)).toHaveText("—");
      await expect(cells.nth(7)).toHaveText("0");
    }

    await expect(
      page.getByRole("heading", {
        name: "No rankings available",
        exact: true,
      })
    ).toHaveCount(4);

    await page
      .getByRole("link", {
        name: "All Tournaments",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      "/tournaments"
    );
  });

  test("displays correct standings for an abandoned match", async ({
    page,
    request,
  }) => {
    const fixture =
      await createTournamentFixture(request);

    const response = await request.post(
      `/api/matches/${fixture.match._id}/abandon`,
      {
        data: {
          reason: "Abandoned due to rain",
        },
      }
    );

    expect(response.ok()).toBeTruthy();

    await page.goto(
      `/tournaments/${fixture.tournament._id}`
    );

    for (const team of [
      fixture.teamA,
      fixture.teamB,
    ]) {
      const row = getStandingRow(
        page,
        team.name
      );

      await expect(row).toBeVisible();

      const cells = row.getByRole("cell");

      await expect(cells.nth(1)).toHaveText("1");
      await expect(cells.nth(2)).toHaveText("0");
      await expect(cells.nth(3)).toHaveText("0");
      await expect(cells.nth(4)).toHaveText("0");
      await expect(cells.nth(5)).toHaveText("1");
      await expect(cells.nth(6)).toHaveText("—");
      await expect(cells.nth(7)).toHaveText("1");
    }

    const resultsSection = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", {
          name: "Results",
          exact: true,
        }),
      });

    await expect(
      resultsSection.getByText(
        "Abandoned due to rain",
        { exact: true }
      )
    ).toBeVisible();
  });
});