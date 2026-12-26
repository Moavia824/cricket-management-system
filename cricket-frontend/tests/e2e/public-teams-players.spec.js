import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

async function createDirectoryFixture(request) {
  const tournament =
    await createTestTournament(request);

  const teamA = await createTestTeam(
    request,
    tournament._id,
    {
      name: `${tournament.name} Warriors`,
      shortName: "MW",
    }
  );

  const teamB = await createTestTeam(
    request,
    tournament._id,
    {
      name: `${tournament.name} Titans`,
      shortName: "DT",
    }
  );

  const batsman = await createTestPlayer(
    request,
    teamA._id,
    {
      name: `${tournament.name} Batsman`,
      role: "BATSMAN",
    }
  );

  const bowler = await createTestPlayer(
    request,
    teamA._id,
    {
      name: `${tournament.name} Bowler`,
      role: "BOWLER",
    }
  );

  const allRounder = await createTestPlayer(
    request,
    teamB._id,
    {
      name: `${tournament.name} All Rounder`,
      role: "ALL_ROUNDER",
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
    batsman,
    bowler,
    allRounder,
    match,
  };
}

function getTeamCard(page, name) {
  return page
    .locator(".team-directory-card")
    .filter({
      has: page.getByRole("heading", {
        name,
        exact: true,
      }),
    });
}

function getPlayerCard(page, name) {
  return page
    .locator(".player-card")
    .filter({
      has: page.getByRole("heading", {
        name,
        exact: true,
      }),
    });
}

test.describe("Public Teams and Players", () => {
  test("searches and filters the team directory", async ({
    page,
    request,
  }) => {
    const first =
      await createDirectoryFixture(request);

    const second =
      await createDirectoryFixture(request);

    await page.goto("/teams");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search teams",
      }
    );

    await search.fill(
      first.teamA.name.toLowerCase()
    );

    await expect(
      getTeamCard(page, first.teamA.name)
    ).toBeVisible();

    await expect(
      getTeamCard(page, first.teamB.name)
    ).not.toBeVisible();

    await search.clear();

    const tournamentFilter = page.getByRole(
      "combobox",
      {
        name: "Tournament",
        exact: true,
      }
    );

    await tournamentFilter.selectOption(
      second.tournament._id
    );

    await expect(
      getTeamCard(page, second.teamA.name)
    ).toBeVisible();

    await expect(
      getTeamCard(page, first.teamA.name)
    ).not.toBeVisible();

    await search.fill(
      `unmatched-${first.tournament._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "No teams found",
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
      tournamentFilter
    ).toHaveValue("ALL");
  });

  test("displays team profile, squad and scheduled fixtures", async ({
    page,
    request,
  }) => {
    const fixture =
      await createDirectoryFixture(request);

    await page.goto("/teams");

    await page
      .getByRole("link", {
        name: `View ${fixture.teamA.name}`,
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      `/teams/${fixture.teamA._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: fixture.teamA.name,
        level: 1,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Squad (2)",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Batsman (1)",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Bowler (1)",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      getPlayerCard(page, fixture.batsman.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, fixture.bowler.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(
        page,
        fixture.allRounder.name
      )
    ).not.toBeVisible();

    await expect(
      page.locator(
        `a[href="/matches/${fixture.match._id}"]`
      )
    ).toBeVisible();
  });

  test("searches players and filters by role", async ({
    page,
    request,
  }) => {
    const fixture =
      await createDirectoryFixture(request);

    await page.goto("/players");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search players",
      }
    );

    await search.fill(
      fixture.batsman.name.toLowerCase()
    );

    await expect(
      getPlayerCard(page, fixture.batsman.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, fixture.bowler.name)
    ).not.toBeVisible();

    await search.clear();

    await page
      .getByRole("combobox", {
        name: "Tournament",
        exact: true,
      })
      .selectOption(fixture.tournament._id);

    const bowlerButton = page.getByRole(
      "button",
      {
        name: "Bowler",
        exact: true,
      }
    );

    await bowlerButton.click();

    await expect(
      bowlerButton
    ).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      getPlayerCard(page, fixture.bowler.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, fixture.batsman.name)
    ).not.toBeVisible();

    await expect(
      getPlayerCard(
        page,
        fixture.allRounder.name
      )
    ).not.toBeVisible();
  });

  test("updates available teams when tournament filter changes", async ({
    page,
    request,
  }) => {
    const first =
      await createDirectoryFixture(request);

    const second =
      await createDirectoryFixture(request);

    await page.goto("/players");

    const tournamentFilter = page.getByRole(
      "combobox",
      {
        name: "Tournament",
        exact: true,
      }
    );

    const teamFilter = page.getByRole(
      "combobox",
      {
        name: "Team",
        exact: true,
      }
    );

    await tournamentFilter.selectOption(
      first.tournament._id
    );

    await teamFilter.selectOption(
      first.teamA._id
    );

    await expect(
      getPlayerCard(page, first.batsman.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, first.bowler.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, first.allRounder.name)
    ).not.toBeVisible();

    await tournamentFilter.selectOption(
      second.tournament._id
    );

    await expect(teamFilter).toHaveValue("ALL");

    await expect(
      teamFilter.locator(
        `option[value="${first.teamA._id}"]`
      )
    ).toHaveCount(0);

    await expect(
      teamFilter.locator(
        `option[value="${second.teamA._id}"]`
      )
    ).toHaveCount(1);

    await expect(
      getPlayerCard(page, second.batsman.name)
    ).toBeVisible();

    await expect(
      getPlayerCard(page, first.batsman.name)
    ).not.toBeVisible();
  });

  test("opens player profile with initial performance statistics", async ({
    page,
    request,
  }) => {
    const fixture =
      await createDirectoryFixture(request);

    await page.goto("/players");

    await page
      .getByRole("link", {
        name:
          `View profile of ${fixture.batsman.name}`,
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      `/players/${fixture.batsman._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: fixture.batsman.name,
        level: 1,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: fixture.teamA.name,
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/teams/${fixture.teamA._id}`
    );

    await expect(
      page.getByRole("link", {
        name: fixture.tournament.name,
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/tournaments/${fixture.tournament._id}`
    );

    const performanceOverview = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", {
          name: "Performance Overview",
          exact: true,
        }),
      });

    for (const label of [
      "Completed Matches",
      "Total Runs",
      "Total Wickets",
    ]) {
      const statCard = performanceOverview
        .locator(".stat-card")
        .filter({
          has: page.getByText(label, {
            exact: true,
          }),
        });

      await expect(
        statCard.locator(".stat-card-value")
      ).toHaveText("0");
    }

    await expect(
      page.getByRole("heading", {
        name: "Batting Performance",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Bowling Performance",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByText(
        "No completed batting innings recorded."
      )
    ).toBeVisible();

    await expect(
      page.getByText(
        "No completed bowling innings recorded."
      )
    ).toBeVisible();
  });
});