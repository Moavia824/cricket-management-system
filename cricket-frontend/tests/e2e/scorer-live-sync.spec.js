import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
} from "./helpers/scoringData.js";

// --------------------------------------------------
// Test helpers
// --------------------------------------------------

async function prepareLiveMatch(request, overs = 2) {
  const fixture = await createScoringFixture(request, {
    overs,
  });

  const started = await startScoringFixture(
    request,
    fixture,
  );

  return setupScoringFixture(request, started);
}

async function recordDelivery(
  request,
  inningsId,
  overrides = {},
) {
  const response = await request.post(
    `/api/innings/${inningsId}/deliveries`,
    {
      data: {
        clientEventId: randomUUID(),
        runsOffBat: 0,
        boundary: 0,
        extras: {},
        wicket: null,
        ...overrides,
      },
    },
  );

  expect(response.status()).toBe(201);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function prepareChase(request) {
  const fixture = await prepareLiveMatch(request, 1);

  // First innings finishes on zero runs.

  for (let index = 0; index < 6; index += 1) {
    await recordDelivery(
      request,
      fixture.innings._id,
    );
  }

  const completion = await request.post(
    `/api/innings/${fixture.innings._id}/complete`,
  );

  expect(completion.status()).toBe(200);

  const completionBody = await completion.json();

  expect(completionBody.success).toBe(true);

  const secondInnings =
    completionBody.data.secondInnings;

  expect(secondInnings.target).toBe(1);

  const setup = await request.post(
    `/api/innings/${secondInnings._id}/setup`,
    {
      data: {
        striker: fixture.playersB[0]._id,
        nonStriker: fixture.playersB[1]._id,
        bowler: fixture.playersA[0]._id,
      },
    },
  );

  expect(setup.status()).toBe(200);

  expect((await setup.json()).success).toBe(true);

  return {
    ...fixture,
    secondInnings,
  };
}

async function completeMatch(request, fixture) {
  const inningsId = fixture.secondInnings._id;

  const winningDelivery = await recordDelivery(
    request,
    inningsId,
    {
      runsOffBat: 1,
    },
  );

  expect(winningDelivery.readyToComplete).toBe(true);

  const response = await request.post(
    `/api/innings/${inningsId}/complete`,
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.match.status).toBe("COMPLETED");
  expect(body.data.result.margin).toBe(10);
  expect(body.data.result.marginType).toBe("WICKETS");

  return body.data;
}

function matchCard(container, matchId) {
  return container.locator(
    `.match-card:has(a[href="/matches/${matchId}"])`,
  );
}

function publicTeam(page, teamName) {
  return page.locator(".summary-team").filter({
    has: page.getByRole("heading", {
      name: teamName,
      exact: true,
    }),
  });
}

async function expectPublicScore(
  page,
  teamName,
  score,
  timeout = 15000,
) {
  await expect(
    publicTeam(page, teamName)
      .locator(".summary-team-score"),
  ).toHaveText(score, { timeout });
}

async function expectTournamentStat(
  page,
  label,
  value,
  timeout = 35000,
) {
  const stat = page.locator(".overview-stat").filter({
    has: page.getByText(label, {
      exact: true,
    }),
  });

  await expect(stat.locator("strong"))
    .toHaveText(String(value), { timeout });
}

// --------------------------------------------------
// Test suite
// --------------------------------------------------

test.describe("Public Live Score Synchronization", () => {
  test.setTimeout(120000);

  // TEST 1

  test("automatically updates the public scorecard after scoring and undo", async ({
    page,
    request,
  }) => {
    const fixture = await prepareLiveMatch(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/matches/${fixture.match._id}`,
    );

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "0/0",
    );

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();

    const boundary = await recordDelivery(
      request,
      inningsId,
      {
        runsOffBat: 4,
        boundary: 4,
      },
    );

    // No manual refresh.

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "4/0",
    );

    await expect(
      publicTeam(page, fixture.teamA.name)
        .locator(".summary-overs"),
    ).toHaveText("0.1 / 2 overs");

    // Verify individual batting statistics also update.

    const battingTable = page.getByRole("region", {
      name: "Batting scorecard table",
    });

    const batsman = battingTable.getByRole("row").filter({
      has: page.getByRole("link", {
        name: fixture.playersA[0].name,
        exact: true,
      }),
    });

    await expect(batsman).toBeVisible();

    await expect(
      batsman.getByRole("cell").nth(0),
    ).toHaveText("4");

    await expect(
      batsman.getByRole("cell").nth(1),
    ).toHaveText("1");

    await expect(
      batsman.getByRole("cell").nth(2),
    ).toHaveText("1");

    // Undo from the real backend.

    const undo = await request.post(
      `/api/innings/${inningsId}/undo`,
      {
        data: {
          clientEventId:
            boundary.ballEvent.clientEventId,
        },
      },
    );

    expect(undo.status()).toBe(200);

    expect((await undo.json()).success).toBe(true);

    // Public page must automatically restore the score.

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "0/0",
    );

    await expect(
      publicTeam(page, fixture.teamA.name)
        .locator(".summary-overs"),
    ).toHaveText("0.0 / 2 overs");
  });

  // TEST 2

  test("automatically refreshes live match cards on the public dashboard", async ({
    page,
    request,
  }) => {
    const fixture = await prepareLiveMatch(request);

    const inningsId = fixture.innings._id;

    await page.goto("/");

    const liveSection = page
      .locator(".dashboard-section")
      .filter({
        has: page.getByRole("heading", {
          name: "Live Matches",
          exact: true,
        }),
      });

    const card = matchCard(
      liveSection,
      fixture.match._id,
    );

    await expect(card).toBeVisible({
      timeout: 20000,
    });

    await expect(
      card.locator(".status-badge"),
    ).toHaveText("Live");

    const battingTeam = card.locator(".match-team")
      .filter({
        has: page.getByText(fixture.teamA.name, {
          exact: true,
        }),
      });

    await expect(
      battingTeam.locator(".team-score strong"),
    ).toHaveText("0/0");

    // Record a six.

    await recordDelivery(request, inningsId, {
      runsOffBat: 6,
      boundary: 6,
    });

    // Dashboard uses the ten-second live polling interval.

    await expect(
      battingTeam.locator(".team-score strong"),
    ).toHaveText("6/0", {
      timeout: 25000,
    });

    await expect(
      battingTeam.locator(".team-score"),
    ).toContainText("0.1 / 2 overs");

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();
  });

  // TEST 3

  test("automatically changes a scheduled public match into a live match", async ({
    page,
    request,
  }) => {
    const fixture = await createScoringFixture(request, {
      overs: 2,
    });

    await page.goto(
      `/matches/${fixture.match._id}`,
    );

    const summary = page.locator(".match-summary");

    await expect(
      summary.locator(".status-badge"),
    ).toHaveText("Scheduled");

    await expect(
      summary.getByText("Match yet to begin", {
        exact: true,
      }),
    ).toBeVisible();

    // Initialize the match through the real API.

    const started = await startScoringFixture(
      request,
      fixture,
    );

    const configured = await setupScoringFixture(
      request,
      started,
    );

    // Scheduled scorecards poll every 15 seconds.

    await expect(
      summary.locator(".status-badge"),
    ).toHaveText("Live", {
      timeout: 30000,
    });

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "0/0",
    );

    // Once LIVE, the interval changes to five seconds.

    await recordDelivery(
      request,
      configured.innings._id,
      {
        runsOffBat: 2,
      },
    );

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "2/0",
      15000,
    );

    await expect(
      summary.getByText("Match in progress", {
        exact: true,
      }),
    ).toBeVisible();
  });

  // TEST 4

  test("preserves match directory search and status filters during automatic updates", async ({
    page,
    request,
  }) => {
    const fixture = await createScoringFixture(request, {
      overs: 2,
    });

    await page.goto("/matches");

    const card = matchCard(page, fixture.match._id);

    await expect(card).toBeVisible({
      timeout: 15000,
    });

    await expect(
      card.locator(".status-badge"),
    ).toHaveText("Scheduled");

    const search = page.getByRole("searchbox", {
      name: "Search matches",
    });

    await search.fill(fixture.tournament.name);

    const liveFilter = page.getByRole("button", {
      name: "Live",
      exact: true,
    });

    await liveFilter.click();

    await expect(card).toHaveCount(0);

    await expect(
      page.getByText("No matches found", {
        exact: true,
      }),
    ).toBeVisible();

    // Start the scheduled match.

    await startScoringFixture(request, fixture);

    // Wait for the automatic matches directory refresh.

    await expect(card).toBeVisible({
      timeout: 45000,
    });

    await expect(
      card.locator(".status-badge"),
    ).toHaveText("Live");

    // Search and filter selection must not reset.

    await expect(search).toHaveValue(
      fixture.tournament.name,
    );

    await expect(liveFilter)
      .toHaveAttribute("aria-pressed", "true");

    await expect(
      page.locator(".matches-count"),
    ).toContainText("Showing 1 of");

    await expect(
      page.locator(".matches-grid .match-card"),
    ).toHaveCount(1);
  });

  // TEST 5

  test("automatically displays the match result and stops polling after completion", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request);

    const matchId = fixture.match._id;

    // Install Playwright's controllable browser clock.

    await page.clock.install();

    let scorecardRequests = 0;

    page.on("request", (outgoingRequest) => {
      if (
        outgoingRequest.method() === "GET" &&
        new URL(outgoingRequest.url()).pathname ===
          `/api/matches/${matchId}/scorecard`
      ) {
        scorecardRequests += 1;
      }
    });

    await page.goto(`/matches/${matchId}`);

    await expect(
      page.locator(".match-summary .status-badge"),
    ).toHaveText("Live");

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();

    // Finalize the chase through the real backend.

    await completeMatch(request, fixture);

    await expect(
      page.locator(".match-summary .status-badge"),
    ).toHaveText("Completed", {
      timeout: 20000,
    });

    await expect(
      page.locator(".summary-result"),
    ).toHaveText(
      `${fixture.teamB.name} won by 10 wickets`,
    );

    await expect(
      page.getByText("Auto-refresh stopped", {
        exact: true,
      }),
    ).toBeVisible();

    const requestsAfterCompletion = scorecardRequests;

    // Advance browser time without a fixed test sleep.

    await page.clock.fastForward(30000);

    expect(scorecardRequests).toBe(
      requestsAfterCompletion,
    );

    // The completed result remains displayed.

    await expect(
      page.locator(".summary-result"),
    ).toHaveText(
      `${fixture.teamB.name} won by 10 wickets`,
    );
  });

  // TEST 6

  test("preserves stale scorecard data and automatically recovers after a polling failure", async ({
    page,
    request,
  }) => {
    const fixture = await prepareLiveMatch(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await recordDelivery(request, inningsId, {
      runsOffBat: 4,
      boundary: 4,
    });

    await page.goto(`/matches/${matchId}`);

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "4/0",
    );

    const routePattern =
      `**/api/matches/${matchId}/scorecard`;

    // Simulate a temporary polling failure.

    await page.route(routePattern, async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Temporary test outage",
        }),
      });
    });

    // The next scheduled poll must fail.

    await expect(
      page.getByText("Updates delayed", {
        exact: true,
      }),
    ).toBeVisible({
      timeout: 20000,
    });

    await expect(
      page.locator(".live-refresh-warning"),
    ).toContainText(
      "Showing previously retrieved data",
    );

    // Existing score must remain available.

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "4/0",
    );

    // New delivery is recorded while the
    // public viewer temporarily has stale data.

    await recordDelivery(request, inningsId, {
      runsOffBat: 2,
    });

    // Restore the public API connection.

    await page.unroute(routePattern);

    // Automatic retry interval is 15 seconds.

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "6/0",
      30000,
    );

    await expect(
      page.locator(".live-refresh-warning"),
    ).toHaveCount(0);

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();
  });

  // TEST 7

  test("automatically updates tournament match groups after match completion", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request);

    const tournamentId = fixture.tournament._id;
    const matchId = fixture.match._id;

    await page.goto(`/tournaments/${tournamentId}`);

    const liveSection = page
      .locator(".tournament-section")
      .filter({
        has: page.getByRole("heading", {
          name: "Live Matches",
          exact: true,
        }),
      });

    const resultsSection = page
      .locator(".tournament-section")
      .filter({
        has: page.getByRole("heading", {
          name: "Results",
          exact: true,
        }),
      });

    await expect(
      matchCard(liveSection, matchId),
    ).toBeVisible({
      timeout: 20000,
    });

    await expectTournamentStat(page, "Live", 1);

    await expectTournamentStat(page, "Completed", 0);

    await expect(
      matchCard(resultsSection, matchId),
    ).toHaveCount(0);

    // Complete the live fixture.

    await completeMatch(request, fixture);

    // Tournament details poll every 20 seconds
    // while a live match exists.

    await expect(
      matchCard(liveSection, matchId),
    ).toHaveCount(0, {
      timeout: 40000,
    });

    const resultCard = matchCard(
      resultsSection,
      matchId,
    );

    await expect(resultCard).toBeVisible();

    await expect(
      resultCard.locator(".status-badge"),
    ).toHaveText("Completed");

    await expect(
      resultCard.locator(".match-result"),
    ).toHaveText(
      `${fixture.teamB.name} won by 10 wickets`,
    );

    await expectTournamentStat(page, "Live", 0);

    await expectTournamentStat(page, "Completed", 1);

    await expectTournamentStat(page, "Total Matches", 1);
  });

  // TEST 8

  test("pauses polling while the page is hidden and refreshes immediately when visible", async ({
    page,
    request,
  }) => {
    const fixture = await prepareLiveMatch(request);

    const matchId = fixture.match._id;
    const inningsId = fixture.innings._id;

    await page.clock.install();

    let scorecardRequests = 0;

    page.on("request", (outgoingRequest) => {
      if (
        outgoingRequest.method() === "GET" &&
        new URL(outgoingRequest.url()).pathname ===
          `/api/matches/${matchId}/scorecard`
      ) {
        scorecardRequests += 1;
      }
    });

    await page.goto(`/matches/${matchId}`);

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "0/0",
    );

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();

    // Simulate a hidden browser tab.

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });

      document.dispatchEvent(
        new Event("visibilitychange"),
      );
    });

    const requestsBeforeHiddenPeriod =
      scorecardRequests;

    // Advance beyond multiple live polling intervals.

    await page.clock.fastForward(20000);

    expect(scorecardRequests).toBe(
      requestsBeforeHiddenPeriod,
    );

    // Record a delivery while the viewer is hidden.

    await recordDelivery(request, inningsId, {
      runsOffBat: 3,
    });

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "0/0",
    );

    // Simulate the viewer returning to the tab.

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/matches/${matchId}/scorecard` &&
          response.request().method() === "GET",
      ),

      page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: false,
        });

        document.dispatchEvent(
          new Event("visibilitychange"),
        );
      }),
    ]);

    expect(response.status()).toBe(200);

    // Returning to the tab triggers immediate refresh.

    await expectPublicScore(
      page,
      fixture.teamA.name,
      "3/0",
    );

    expect(scorecardRequests).toBeGreaterThan(
      requestsBeforeHiddenPeriod,
    );

    await expect(
      page.getByText("Auto-refresh enabled", {
        exact: true,
      }),
    ).toBeVisible();
  });
});