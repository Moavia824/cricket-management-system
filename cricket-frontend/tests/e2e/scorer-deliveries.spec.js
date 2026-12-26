import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
  readScoringResource,
  recordScoringDelivery,
} from "./helpers/scoringData.js";

async function createReadyFixture(request) {
  const fixture =
    await createScoringFixture(request);

  const live =
    await startScoringFixture(
      request,
      fixture
    );

  return setupScoringFixture(
    request,
    live
  );
}

async function openScoringPage(
  page,
  fixture
) {
  await page.goto(
    `/scorer/matches/${fixture.match._id}`
  );

  await expect(
    page.getByRole("heading", {
      name: "Record Delivery",
      exact: true,
    })
  ).toBeVisible();
}

function scoreboardStat(page, label) {
  return page
    .locator(".scorer-scoreboard-stats > div")
    .filter({
      has: page.getByText(label, {
        exact: true,
      }),
    })
    .locator("strong");
}

function currentPlayer(page, label) {
  return page
    .locator(".scorer-current-player")
    .filter({
      has: page.getByText(label, {
        exact: true,
      }),
    })
    .locator("strong");
}

async function getInnings(request, fixture) {
  return readScoringResource(
    request,
    `/api/innings/${fixture.innings._id}`
  );
}

async function getDeliveries(
  request,
  fixture
) {
  return readScoringResource(
    request,

    `/api/innings/${fixture.innings._id}/deliveries`
  );
}

async function getScorecard(
  request,
  fixture
) {
  return readScoringResource(
    request,

    `/api/matches/${fixture.match._id}/scorecard`
  );
}

test.describe("Scorer Ball-by-Ball Deliveries", () => {
  test.setTimeout(60000);

  test("records a dot ball and increments the legal delivery count", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("12");

    const recorded =
      await recordScoringDelivery(
        page,
        fixture.innings._id,
        "Record dot ball"
      );

    expect(
      recorded.ballEvent.sequence
    ).toBe(1);

    expect(
      recorded.ballEvent.legalBallsBefore
    ).toBe(0);

    expect(
      recorded.ballEvent.runsOffBat
    ).toBe(0);

    expect(
      recorded.ballEvent.boundary
    ).toBe(0);

    expect(
      recorded.ballEvent.isLegalDelivery
    ).toBe(true);

    expect(recorded.innings.totalRuns).toBe(
      0
    );

    expect(recorded.innings.legalBalls).toBe(
      1
    );

    expect(recorded.overs).toBe("0.1");
    expect(recorded.remainingBalls).toBe(11);

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("11");

    await expect(
      scoreboardStat(page, "Run Rate")
    ).toHaveText("0.00");

    await expect(
      page.getByText(
        "1 recorded deliveries",
        { exact: true }
      )
    ).toBeVisible();

    // Dot ball must not rotate strike.
    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.currentStriker).toBe(
      fixture.openingPlayers.striker
    );

    expect(saved.currentNonStriker).toBe(
      fixture.openingPlayers.nonStriker
    );

    expect(saved.currentBowler).toBe(
      fixture.openingPlayers.bowler
    );

    expect(saved.nextDeliverySequence).toBe(
      2
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(1);

    expect(deliveries[0]._id).toBe(
      recorded.ballEvent._id
    );
  });

  test("records normal runs and correctly rotates strike after odd completed runs", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    const striker = fixture.playersA[0];
    const nonStriker = fixture.playersA[1];

    const cases = [
      {
        runs: 1,
        total: 1,
        balls: 1,
        batsman: striker,
        nextStriker: nonStriker,
        nextNonStriker: striker,
      },

      {
        runs: 2,
        total: 3,
        balls: 2,
        batsman: nonStriker,
        nextStriker: nonStriker,
        nextNonStriker: striker,
      },

      {
        runs: 3,
        total: 6,
        balls: 3,
        batsman: nonStriker,
        nextStriker: striker,
        nextNonStriker: nonStriker,
      },

      {
        runs: 5,
        total: 11,
        balls: 4,
        batsman: striker,
        nextStriker: nonStriker,
        nextNonStriker: striker,
      },
    ];

    for (const item of cases) {
      const result =
        await recordScoringDelivery(
          page,
          fixture.innings._id,

          `Record ${item.runs} non-boundary runs`
        );

      expect(
        result.ballEvent.striker
      ).toBe(item.batsman._id);

      expect(
        result.ballEvent.runsOffBat
      ).toBe(item.runs);

      expect(
        result.ballEvent.runsCompleted
      ).toBe(item.runs);

      expect(
        result.ballEvent.boundary
      ).toBe(0);

      expect(
        result.innings.totalRuns
      ).toBe(item.total);

      expect(
        result.innings.legalBalls
      ).toBe(item.balls);

      expect(
        result.innings.currentStriker
      ).toBe(item.nextStriker._id);

      expect(
        result.innings.currentNonStriker
      ).toBe(item.nextNonStriker._id);

      await expect(
        currentPlayer(page, "Striker")
      ).toHaveText(
        item.nextStriker.name
      );

      await expect(
        currentPlayer(page, "Non-Striker")
      ).toHaveText(
        item.nextNonStriker.name
      );
    }

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(11);
    expect(saved.legalBalls).toBe(4);
    expect(saved.overs).toBe("0.4");
    expect(saved.extras).toBe(0);
    expect(saved.wickets).toBe(0);

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(4);

    expect(
      deliveries.map(
        (delivery) => delivery.sequence
      )
    ).toEqual([1, 2, 3, 4]);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const batting =
      scorecard.innings[0].batting;

    const firstBatter = batting.find(
      (player) =>
        player.playerId === striker._id
    );

    const secondBatter = batting.find(
      (player) =>
        player.playerId === nonStriker._id
    );

    expect(firstBatter.runs).toBe(6);
    expect(firstBatter.balls).toBe(2);

    expect(secondBatter.runs).toBe(5);
    expect(secondBatter.balls).toBe(2);
  });

  test("distinguishes actual boundaries from non-boundary fours and sixes", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    const cases = [
      {
        button: "Record 4 non-boundary runs",
        runs: 4,
        boundary: 0,
        completed: 4,
      },

      {
        button: "Record 6 non-boundary runs",
        runs: 6,
        boundary: 0,
        completed: 6,
      },

      {
        button: "Four (4)",
        runs: 4,
        boundary: 4,
        completed: 0,
      },

      {
        button: "Six (6)",
        runs: 6,
        boundary: 6,
        completed: 0,
      },
    ];

    for (const item of cases) {
      const result =
        await recordScoringDelivery(
          page,
          fixture.innings._id,
          item.button
        );

      expect(
        result.ballEvent.runsOffBat
      ).toBe(item.runs);

      expect(
        result.ballEvent.boundary
      ).toBe(item.boundary);

      expect(
        result.ballEvent.runsCompleted
      ).toBe(item.completed);

      expect(
        result.ballEvent.isLegalDelivery
      ).toBe(true);
    }

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(20);
    expect(saved.legalBalls).toBe(4);
    expect(saved.overs).toBe("0.4");
    expect(saved.extras).toBe(0);

    // No strike rotation for even runs
    // or boundaries.
    expect(saved.currentStriker).toBe(
      fixture.openingPlayers.striker
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(
      deliveries.map(
        (delivery) => delivery.runsOffBat
      )
    ).toEqual([4, 6, 4, 6]);

    expect(
      deliveries.map(
        (delivery) => delivery.boundary
      )
    ).toEqual([0, 0, 4, 6]);

    // Verify actual scorecard statistics.
    const scorecard = await getScorecard(
      request,
      fixture
    );

    const innings = scorecard.innings[0];

    const batter = innings.batting.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.striker
    );

    expect(batter.runs).toBe(20);
    expect(batter.balls).toBe(4);

    // Only the actual boundaries count.
    expect(batter.fours).toBe(1);
    expect(batter.sixes).toBe(1);
    expect(batter.strikeRate).toBe(500);

    const bowler = innings.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(20);
    expect(bowler.legalBalls).toBe(4);
    expect(bowler.overs).toBe("0.4");
    expect(bowler.economy).toBe(30);

    // Verify boundary-specific history styling.
    const recent = page.getByRole("list", {
      name: "Last six recorded deliveries",
      exact: true,
    });

    await expect(
      recent.getByRole("listitem")
    ).toHaveCount(4);

    await expect(
      recent.locator(
        ".delivery-token--normal"
      )
    ).toHaveCount(2);

    await expect(
      recent.locator(
        ".delivery-token--boundary"
      )
    ).toHaveCount(2);

    await expect(
      scoreboardStat(page, "Run Rate")
    ).toHaveText("30.00");
  });

  test("preserves score, delivery history and current players after reload", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Record 1 non-boundary runs"
    );

    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Four (4)"
    );

    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Record 2 non-boundary runs"
    );

    const before = await getInnings(
      request,
      fixture
    );

    expect(before.totalRuns).toBe(7);
    expect(before.legalBalls).toBe(3);
    expect(before.overs).toBe("0.3");

    await page.reload();

    await expect(
      page.locator(
        ".scorer-scoreboard-score"
      )
    ).toHaveText("7/0");

    await expect(
      page.locator(".scorer-scoreboard")
        .getByText("0.3 / 2 overs", {
          exact: true,
        })
    ).toBeVisible();

    await expect(
      page.getByText(
        "3 recorded deliveries",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(
      fixture.playersA[1].name
    );

    await expect(
      currentPlayer(page, "Non-Striker")
    ).toHaveText(
      fixture.playersA[0].name
    );

    await expect(
      currentPlayer(page, "Bowler")
    ).toHaveText(
      fixture.playersB[0].name
    );

    const recent = page.getByRole("list", {
      name: "Last six recorded deliveries",
      exact: true,
    });

    await expect(
      recent.locator(".delivery-token")
    ).toHaveText(["1", "4", "2"]);

    await expect(
      recent.locator(".recent-ball-label")
    ).toHaveText([
      "0.1",
      "0.2",
      "0.3",
    ]);

    const after = await getInnings(
      request,
      fixture
    );

    expect(after.totalRuns).toBe(
      before.totalRuns
    );

    expect(after.legalBalls).toBe(
      before.legalBalls
    );

    expect(after.currentStriker).toBe(
      before.currentStriker
    );

    expect(after.nextDeliverySequence).toBe(
      4
    );

    // Continue scoring after reload.
    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Record dot ball"
    );

    const final = await getInnings(
      request,
      fixture
    );

    expect(final.totalRuns).toBe(7);
    expect(final.legalBalls).toBe(4);
    expect(final.nextDeliverySequence).toBe(5);
  });

  test("rejects invalid delivery payloads without changing the innings", async ({
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const endpoint =
      `/api/innings/${fixture.innings._id}/deliveries`;

    const cases = [
      {
        data: {
          runsOffBat: 1,
        },

        message:
          "Valid clientEventId is required",
      },

      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: -1,
        },

        message:
          "Invalid runs off bat",
      },

      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 7,
        },

        message:
          "Invalid runs off bat",
      },

      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 1.5,
        },

        message:
          "Invalid runs off bat",
      },

      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 4,
          boundary: 6,
        },

        message:
          "Invalid boundary",
      },

      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 3,
          boundary: 3,
        },

        message:
          "Invalid boundary",
      },
    ];

    for (const invalidCase of cases) {
      const response = await request.post(
        endpoint,
        {
          data: invalidCase.data,
        }
      );

      expect(response.status()).toBe(400);

      const body = await response.json();

      expect(body.success).toBe(false);

      expect(body.message).toBe(
        invalidCase.message
      );
    }

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(0);
    expect(saved.legalBalls).toBe(0);
    expect(saved.wickets).toBe(0);
    expect(saved.extras).toBe(0);

    expect(saved.nextDeliverySequence).toBe(
      1
    );

    expect(saved.currentStriker).toBe(
      fixture.openingPlayers.striker
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(0);
  });

  test("prevents recording deliveries before opening players are configured", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request);

    const live =
      await startScoringFixture(
        request,
        fixture
      );

    // Intentionally skip setupScoringFixture.

    await page.goto(
      `/scorer/matches/${live.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      })
    ).toHaveCount(0);

    // Verify that the backend rejects
    // direct delivery submissions as well.
    const response = await request.post(
      `/api/innings/${live.innings._id}/deliveries`,
      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 4,
          boundary: 4,
          extras: {},
          wicket: null,
        },
      }
    );

    expect(response.status()).toBe(409);

    expect(
      (await response.json()).message
    ).toBe(
      "Select active batsmen and bowler first"
    );

    const saved = await getInnings(
      request,
      live
    );

    expect(saved.totalRuns).toBe(0);
    expect(saved.legalBalls).toBe(0);

    const deliveries = await getDeliveries(
      request,
      live
    );

    expect(deliveries).toHaveLength(0);
  });
});