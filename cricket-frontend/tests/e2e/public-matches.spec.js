import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestMatch,
} from "./helpers/testData.js";

async function createMatchFixture(request) {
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

function getMatchCard(page, matchId) {
  return page
    .locator(".match-card")
    .filter({
      has: page.locator(
        `a[href="/matches/${matchId}"]`
      ),
    });
}

test.describe("Public Matches Directory", () => {
  test("searches matches by team and tournament name", async ({
    page,
    request,
  }) => {
    const first =
      await createMatchFixture(request);

    const second =
      await createMatchFixture(request);

    await page.goto("/matches");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search matches",
      }
    );

    await expect(
      getMatchCard(page, first.match._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, second.match._id)
    ).toBeVisible();

    await search.fill(
      first.teamA.name.toLowerCase()
    );

    await expect(
      getMatchCard(page, first.match._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, second.match._id)
    ).not.toBeVisible();

    await search.fill(
      second.tournament.name.toUpperCase()
    );

    await expect(
      getMatchCard(page, second.match._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, first.match._id)
    ).not.toBeVisible();
  });

  test("filters matches by selected tournament", async ({
    page,
    request,
  }) => {
    const first =
      await createMatchFixture(request);

    const second =
      await createMatchFixture(request);

    await page.goto("/matches");

    const tournamentFilter = page.getByRole(
      "combobox",
      {
        name: "Tournament",
        exact: true,
      }
    );

    await tournamentFilter.selectOption(
      first.tournament._id
    );

    await expect(tournamentFilter).toHaveValue(
      first.tournament._id
    );

    await expect(
      getMatchCard(page, first.match._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, second.match._id)
    ).not.toBeVisible();

    await tournamentFilter.selectOption("ALL");

    await expect(
      getMatchCard(page, second.match._id)
    ).toBeVisible();
  });

  test("filters upcoming and abandoned matches", async ({
    page,
    request,
  }) => {
    const fixture =
      await createMatchFixture(request);

    const abandonedMatch =
      await createTestMatch(request, {
        tournamentId:
          fixture.tournament._id,

        teamAId: fixture.teamA._id,

        teamBId: fixture.teamB._id,

        matchDate:
          fixture.tournament.startDate,
      });

    const abandonResponse =
      await request.post(
        `/api/matches/${abandonedMatch._id}/abandon`,
        {
          data: {
            reason: "Match abandoned due to rain",
          },
        }
      );

    expect(abandonResponse.ok()).toBeTruthy();

    await page.goto("/matches");

    await page
      .getByRole("combobox", {
        name: "Tournament",
        exact: true,
      })
      .selectOption(fixture.tournament._id);

    const upcomingButton = page.getByRole(
      "button",
      {
        name: "Upcoming",
        exact: true,
      }
    );

    await upcomingButton.click();

    await expect(upcomingButton).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      getMatchCard(page, fixture.match._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, abandonedMatch._id)
    ).not.toBeVisible();

    await page
      .getByRole("button", {
        name: "Abandoned",
        exact: true,
      })
      .click();

    await expect(
      getMatchCard(page, abandonedMatch._id)
    ).toBeVisible();

    await expect(
      getMatchCard(page, fixture.match._id)
    ).not.toBeVisible();

    await expect(
      getMatchCard(
        page,
        abandonedMatch._id
      ).getByText("Match abandoned due to rain")
    ).toBeVisible();
  });

  test("resets filters and opens scheduled match details", async ({
    page,
    request,
  }) => {
    const fixture =
      await createMatchFixture(request);

    await page.goto("/matches");

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search matches",
      }
    );

    await search.fill(
      `unmatched-${fixture.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "No matches found",
        exact: true,
      })
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Reset Filters",
      })
      .click();

    await expect(search).toHaveValue("");

    const matchCard = getMatchCard(
      page,
      fixture.match._id
    );

    await expect(matchCard).toBeVisible();

    await matchCard
      .getByRole("link", {
        name: "Match Details",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      `/matches/${fixture.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "Match Centre",
        level: 1,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "No innings available",
        exact: true,
      })
    ).toBeVisible();

    await page
      .getByRole("link", {
        name: "All Matches",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL("/matches");
  });
});