import { test, expect } from "@playwright/test";

import {
  createScoringFixture,
  startScoringFixture,
} from "./helpers/scoringData.js";

function matchCard(page, matchId) {
  return page
    .locator(".scorer-match-card")
    .filter({
      has: page.locator(
        `a[href="/scorer/matches/${matchId}"]`
      ),
    });
}

function statCard(page, label) {
  return page
    .locator(".stat-card")
    .filter({
      has: page.getByText(label, {
        exact: true,
      }),
    });
}

async function getMatchStatistics(request) {
  const response = await request.get(
    "/api/matches"
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(Array.isArray(body.data)).toBe(true);

  const live = body.data.filter(
    (match) => match.status === "LIVE"
  );

  const scheduled = body.data.filter(
    (match) => match.status === "SCHEDULED"
  );

  const active = [
    ...live,
    ...scheduled,
  ];

  const lineupPending = active.filter(
    (match) =>
      match.teamAPlayers?.length !== 11 ||
      match.teamBPlayers?.length !== 11
  );

  return {
    live: live.length,
    scheduled: scheduled.length,
    lineupPending: lineupPending.length,
  };
}

async function expectStatistics(
  page,
  statistics
) {
  await expect(
    statCard(page, "Live Matches")
      .locator("strong")
  ).toHaveText(String(statistics.live));

  await expect(
    statCard(page, "Scheduled Matches")
      .locator("strong")
  ).toHaveText(String(statistics.scheduled));

  await expect(
    statCard(page, "Playing XI Pending")
      .locator("strong")
  ).toHaveText(
    String(statistics.lineupPending)
  );
}

test.describe("Scorer Dashboard and Match Selection", () => {
  test.setTimeout(60000);

  test("displays accurate scorer dashboard statistics and active matches", async ({
    page,
    request,
  }) => {
    const scheduled =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const live =
      await createScoringFixture(request, {
        withLineup: false,
      });

    await startScoringFixture(
      request,
      live
    );

    const statistics =
      await getMatchStatistics(request);

    await page.goto("/scorer");

    await expect(
      page.getByRole("heading", {
        name: "Scorer Dashboard",
        exact: true,
      })
    ).toBeVisible();

    await expectStatistics(
      page,
      statistics
    );

    await expect(
      page.getByRole("heading", {
        name: "Live Matches",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Scheduled Matches",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      matchCard(page, scheduled.match._id)
    ).toBeVisible();

    await expect(
      matchCard(page, live.match._id)
    ).toBeVisible();

    await page
      .getByRole("link", {
        name: "View All Scorer Matches",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/scorer\/matches$/
    );

    await expect(
      page.getByRole("heading", {
        name: "Select Match",
        exact: true,
      })
    ).toBeVisible();
  });

  test("searches and filters active matches while excluding abandoned matches", async ({
    page,
    request,
  }) => {
    const scheduled =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const live =
      await createScoringFixture(request, {
        withLineup: false,
      });

    await startScoringFixture(
      request,
      live
    );

    const abandoned =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const abandonResponse =
      await request.post(
        `/api/matches/${abandoned.match._id}/abandon`,
        {
          data: {
            reason: "E2E scorer exclusion test",
          },
        }
      );

    expect(
      abandonResponse.status()
    ).toBe(200);

    await page.goto("/scorer/matches");

    const scheduledCard = matchCard(
      page,
      scheduled.match._id
    );

    const liveCard = matchCard(
      page,
      live.match._id
    );

    const abandonedCard = matchCard(
      page,
      abandoned.match._id
    );

    await expect(
      scheduledCard
    ).toBeVisible();

    await expect(liveCard).toBeVisible();

    await expect(
      abandonedCard
    ).toHaveCount(0);

    const search = page.getByRole(
      "searchbox",
      {
        name: "Search scorer matches",
        exact: true,
      }
    );

    const filters = page.getByRole(
      "group",
      {
        name: "Match status filters",
        exact: true,
      }
    );

    // Search by team.
    await search.fill(
      scheduled.teamA.name
    );

    await expect(
      scheduledCard
    ).toBeVisible();

    await expect(liveCard).toHaveCount(0);

    // Search by tournament.
    await search.fill(
      live.tournament.name
    );

    await expect(liveCard).toBeVisible();

    await expect(
      scheduledCard
    ).toHaveCount(0);

    await search.fill("");

    // Scheduled-only filter.
    await filters
      .getByRole("button", {
        name: "Scheduled",
        exact: true,
      })
      .click();

    await expect(
      scheduledCard
    ).toBeVisible();

    await expect(liveCard).toHaveCount(0);

    // Live-only filter.
    await filters
      .getByRole("button", {
        name: "Live",
        exact: true,
      })
      .click();

    await expect(liveCard).toBeVisible();

    await expect(
      scheduledCard
    ).toHaveCount(0);

    // Empty search result.
    await search.fill(
      "No matching E2E teams available"
    );

    await expect(
      page.getByText(
        "No matches available",
        { exact: true }
      )
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Reset Filters",
        exact: true,
      })
      .click();

    await expect(search).toHaveValue("");

    await expect(
      filters.getByRole("button", {
        name: "All",
        exact: true,
      })
    ).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect(
      scheduledCard
    ).toBeVisible();

    await expect(liveCard).toBeVisible();

    await expect(
      abandonedCard
    ).toHaveCount(0);
  });

  test("displays pending Playing XI and provides lineup and match setup navigation", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    await page.goto("/scorer/matches");

    const card = matchCard(
      page,
      fixture.match._id
    );

    await expect(card).toBeVisible();

    await expect(
      card.getByText(
        "Playing XI Pending",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      card.getByText(
        "Team A: 0/11 · Team B: 0/11",
        { exact: true }
      )
    ).toBeVisible();

    await card
      .getByRole("link", {
        name: "Review Playing XI",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      new RegExp(
        `/admin/matches/${fixture.match._id}/lineup$`
      )
    );

    await expect(
      page.getByRole("heading", {
        name: "Playing XI",
        exact: true,
      })
    ).toBeVisible();

    await page.goto("/scorer/matches");

    await card
      .getByRole("link", {
        name: "Match Setup",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      new RegExp(
        `/scorer/matches/${fixture.match._id}$`
      )
    );

    await expect(
      page.getByRole("heading", {
        name: "Match Initialization",
        exact: true,
      })
    ).toBeVisible();
  });

  test("displays configured Playing XI and resumes live scoring", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request);

    await page.goto("/scorer/matches");

    const card = matchCard(
      page,
      fixture.match._id
    );

    await expect(card).toBeVisible();

    await expect(
      card.getByText(
        "Playing XI Configured",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      card.getByText(
        "Team A: 11/11 · Team B: 11/11",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      card.getByRole("link", {
        name: "Review Playing XI",
        exact: true,
      })
    ).toHaveCount(0);

    await expect(
      card.getByRole("link", {
        name: "Match Setup",
        exact: true,
      })
    ).toBeVisible();

    // Initialize match through backend
    // before testing resume navigation.
    await startScoringFixture(
      request,
      fixture
    );

    await page
      .getByRole("button", {
        name: "Refresh",
        exact: true,
      })
      .click();

    await expect(
      card.getByText("Live", {
        exact: true,
      })
    ).toBeVisible();

    await card
      .getByRole("link", {
        name: "Resume Scoring",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      new RegExp(
        `/scorer/matches/${fixture.match._id}$`
      )
    );

    await expect(
      page.getByRole("heading", {
        name: "Scorer Match Workspace",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Match Initialization",
        exact: true,
      })
    ).toHaveCount(0);
  });

  test("navigates between scorer pages and the public website", async ({
    page,
  }) => {
    await page.goto("/scorer");

    const navigation = page.getByRole(
      "navigation",
      {
        name: "Scorer navigation",
        exact: true,
      }
    );

    await expect(
      navigation
    ).toBeVisible();

    await expect(
      page.getByText(
        "Local development workspace — authentication is not enabled.",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      navigation.getByRole("link", {
        name: "Dashboard",
        exact: true,
      })
    ).toHaveAttribute(
      "aria-current",
      "page"
    );

    await navigation
      .getByRole("link", {
        name: "Matches",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/scorer\/matches$/
    );

    await expect(
      page.getByRole("heading", {
        name: "Select Match",
        exact: true,
      })
    ).toBeVisible();

    await navigation
      .getByRole("link", {
        name: "Dashboard",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/scorer$/
    );

    await expect(
      page.getByRole("heading", {
        name: "Scorer Dashboard",
        exact: true,
      })
    ).toBeVisible();

    await navigation
      .getByRole("link", {
        name: "Public Website",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      "http://127.0.0.1:5174/"
    );
  });

  test("refreshes the scorer dashboard after a new match is scheduled", async ({
    page,
    request,
  }) => {
    const before =
      await getMatchStatistics(request);

    await page.goto("/scorer");

    await expectStatistics(
      page,
      before
    );

    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    await page
      .getByRole("button", {
        name: "Refresh",
        exact: true,
      })
      .click();

    await expectStatistics(page, {
      live: before.live,

      scheduled:
        before.scheduled + 1,

      lineupPending:
        before.lineupPending + 1,
    });

    const card = matchCard(
      page,
      fixture.match._id
    );

    await expect(card).toBeVisible();

    await expect(
      card.getByText(
        "Playing XI Pending",
        { exact: true }
      )
    ).toBeVisible();
  });
});