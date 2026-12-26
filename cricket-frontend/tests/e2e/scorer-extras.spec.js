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

async function recordExtra(
  page,
  fixture,
  mode,
  buttonName
) {
  await page
    .getByRole("group", {
      name: "Delivery type",
      exact: true,
    })
    .getByRole("button", {
      name: mode,
      exact: true,
    })
    .click();

  return recordScoringDelivery(
    page,
    fixture.innings._id,
    buttonName
  );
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
  const scorecard =
    await readScoringResource(
      request,

      `/api/matches/${fixture.match._id}/scorecard`
    );

  return scorecard.innings[0];
}

test.describe("Scorer Extras and Legal Delivery Handling", () => {
  test.setTimeout(60000);

  test("records wides without consuming legal balls or rotating strike", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    const result = await recordExtra(
      page,
      fixture,
      "Wide",
      "Record Wide (+1)"
    );

    expect(
      result.ballEvent.extras.wides
    ).toBe(1);

    expect(
      result.ballEvent.runsOffBat
    ).toBe(0);

    expect(
      result.ballEvent.isLegalDelivery
    ).toBe(false);

    expect(
      result.ballEvent.runsCompleted
    ).toBe(0);

    expect(result.innings.totalRuns).toBe(
      1
    );

    expect(result.innings.extras).toBe(1);

    expect(result.innings.legalBalls).toBe(
      0
    );

    expect(result.overs).toBe("0.0");

    expect(result.remainingBalls).toBe(12);

    expect(
      result.innings.currentStriker
    ).toBe(
      fixture.openingPlayers.striker
    );

    await expect(
      scoreboardStat(page, "Extras")
    ).toHaveText("1");

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("12");

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(
      fixture.playersA[0].name
    );

    // Another wide must still not consume
    // the first legal delivery.
    await recordExtra(
      page,
      fixture,
      "Wide",
      "Record Wide (+1)"
    );

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(2);
    expect(saved.extras).toBe(2);
    expect(saved.legalBalls).toBe(0);
    expect(saved.overs).toBe("0.0");

    expect(saved.nextDeliverySequence).toBe(
      3
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(2);

    expect(
      deliveries.map(
        (delivery) =>
          delivery.legalBallsBefore
      )
    ).toEqual([0, 0]);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const batter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.striker
    );

    expect(batter.runs).toBe(0);
    expect(batter.balls).toBe(0);

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(2);
    expect(bowler.wides).toBe(2);
    expect(bowler.legalBalls).toBe(0);

    expect(scorecard.extras.total).toBe(2);
  });

  test("records no-ball penalties with batting runs and boundary tracking", async ({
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

    // No-ball without batting runs.
    const first = await recordExtra(
      page,
      fixture,
      "No Ball",
      "Record no-ball with 0 runs off bat"
    );

    expect(first.innings.totalRuns).toBe(1);

    expect(first.innings.legalBalls).toBe(0);

    expect(
      first.ballEvent.extras.noBalls
    ).toBe(1);

    expect(
      first.ballEvent.isLegalDelivery
    ).toBe(false);

    expect(
      first.innings.currentStriker
    ).toBe(striker._id);

    // No-ball with one completed run.
    const second = await recordExtra(
      page,
      fixture,
      "No Ball",
      "Record no-ball with 1 runs off bat"
    );

    expect(second.innings.totalRuns).toBe(3);

    expect(second.innings.legalBalls).toBe(0);

    expect(
      second.ballEvent.runsCompleted
    ).toBe(1);

    // Rotation because of the completed run,
    // not because of the penalty.
    expect(
      second.innings.currentStriker
    ).toBe(nonStriker._id);

    // No-ball with boundary four.
    const third = await recordExtra(
      page,
      fixture,
      "No Ball",
      "No Ball + Four"
    );

    expect(third.innings.totalRuns).toBe(8);

    expect(third.innings.extras).toBe(3);

    expect(third.innings.legalBalls).toBe(0);

    expect(
      third.ballEvent.boundary
    ).toBe(4);

    expect(
      third.ballEvent.runsOffBat
    ).toBe(4);

    expect(
      third.ballEvent.extras.noBalls
    ).toBe(1);

    expect(
      third.innings.currentStriker
    ).toBe(nonStriker._id);

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("12");

    await expect(
      scoreboardStat(page, "Extras")
    ).toHaveText("3");

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const firstBatter = scorecard.batting.find(
      (player) =>
        player.playerId === striker._id
    );

    const secondBatter = scorecard.batting.find(
      (player) =>
        player.playerId === nonStriker._id
    );

    expect(firstBatter.runs).toBe(1);
    expect(firstBatter.balls).toBe(2);

    expect(secondBatter.runs).toBe(4);
    expect(secondBatter.balls).toBe(1);
    expect(secondBatter.fours).toBe(1);

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(8);
    expect(bowler.noBalls).toBe(3);
    expect(bowler.legalBalls).toBe(0);

    expect(scorecard.extras.noBalls).toBe(3);
  });

  test("counts multiple bye runs as one legal delivery and rotates strike only for odd runs", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    // Two bye runs on one delivery.
    const first = await recordExtra(
      page,
      fixture,
      "Byes",
      "Record 2 bye runs"
    );

    expect(first.innings.totalRuns).toBe(2);
    expect(first.innings.extras).toBe(2);
    expect(first.innings.legalBalls).toBe(1);

    expect(first.overs).toBe("0.1");

    expect(
      first.ballEvent.extras.byes
    ).toBe(2);

    expect(
      first.ballEvent.runsOffBat
    ).toBe(0);

    expect(
      first.ballEvent.isLegalDelivery
    ).toBe(true);

    expect(
      first.innings.currentStriker
    ).toBe(
      fixture.openingPlayers.striker
    );

    // One bye on the next delivery.
    const second = await recordExtra(
      page,
      fixture,
      "Byes",
      "Record 1 bye runs"
    );

    expect(second.innings.totalRuns).toBe(3);

    expect(second.innings.legalBalls).toBe(2);

    expect(second.innings.extras).toBe(3);

    expect(
      second.innings.currentStriker
    ).toBe(
      fixture.openingPlayers.nonStriker
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(2);

    expect(
      deliveries.map(
        (delivery) => delivery.extras.byes
      )
    ).toEqual([2, 1]);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    expect(scorecard.extras.byes).toBe(3);

    const batter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.striker
    );

    expect(batter.runs).toBe(0);
    expect(batter.balls).toBe(2);

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(0);
    expect(bowler.legalBalls).toBe(2);

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("10");

    await expect(
      page.getByRole("list", {
        name: "Last six recorded deliveries",
        exact: true,
      }).locator(".delivery-token")
    ).toHaveText(["2B", "1B"]);
  });

  test("records leg-byes as extras while preserving correct legal balls and player positions", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    // Three leg-byes rotate strike.
    const first = await recordExtra(
      page,
      fixture,
      "Leg Byes",
      "Record 3 leg bye runs"
    );

    expect(first.innings.totalRuns).toBe(3);

    expect(first.innings.legalBalls).toBe(1);

    expect(
      first.ballEvent.extras.legByes
    ).toBe(3);

    expect(
      first.innings.currentStriker
    ).toBe(
      fixture.openingPlayers.nonStriker
    );

    // Four leg-byes must not rotate strike
    // or count as a batting boundary.
    const second = await recordExtra(
      page,
      fixture,
      "Leg Byes",
      "Record 4 leg bye runs"
    );

    expect(second.innings.totalRuns).toBe(7);

    expect(second.innings.extras).toBe(7);

    expect(second.innings.legalBalls).toBe(2);

    expect(
      second.ballEvent.boundary
    ).toBe(0);

    expect(
      second.ballEvent.runsOffBat
    ).toBe(0);

    expect(
      second.innings.currentStriker
    ).toBe(
      fixture.openingPlayers.nonStriker
    );

    const scorecard = await getScorecard(
      request,
      fixture
    );

    expect(
      scorecard.extras.legByes
    ).toBe(7);

    expect(scorecard.extras.total).toBe(7);

    for (const batter of scorecard.batting) {
      expect(batter.runs).toBe(0);
      expect(batter.fours).toBe(0);
      expect(batter.sixes).toBe(0);
    }

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(0);
    expect(bowler.legalBalls).toBe(2);

    await expect(
      scoreboardStat(page, "Extras")
    ).toHaveText("7");

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(
      fixture.playersA[1].name
    );

    await expect(
      page.getByRole("list", {
        name: "Last six recorded deliveries",
        exact: true,
      }).locator(".delivery-token")
    ).toHaveText(["3LB", "4LB"]);
  });

  test("calculates mixed legal and illegal deliveries with accurate batting and bowling statistics", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    // Delivery 1: Single.
    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Record 1 non-boundary runs"
    );

    // Delivery 2: Wide.
    await recordExtra(
      page,
      fixture,
      "Wide",
      "Record Wide (+1)"
    );

    // Delivery 3: No-ball + four.
    await recordExtra(
      page,
      fixture,
      "No Ball",
      "No Ball + Four"
    );

    // Delivery 4: Dot ball.
    await recordExtra(
      page,
      fixture,
      "Normal",
      "Record dot ball"
    );

    // Delivery 5: Two byes on one ball.
    await recordExtra(
      page,
      fixture,
      "Byes",
      "Record 2 bye runs"
    );

    // Delivery 6: One leg-bye.
    await recordExtra(
      page,
      fixture,
      "Leg Byes",
      "Record 1 leg bye runs"
    );

    // Delivery 7: Boundary four.
    await recordExtra(
      page,
      fixture,
      "Normal",
      "Four (4)"
    );

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(14);
    expect(saved.extras).toBe(5);
    expect(saved.legalBalls).toBe(5);
    expect(saved.wickets).toBe(0);
    expect(saved.overs).toBe("0.5");

    expect(saved.remainingBalls).toBe(7);

    expect(saved.nextDeliverySequence).toBe(
      8
    );

    await expect(
      page.locator(
        ".scorer-scoreboard-score"
      )
    ).toHaveText("14/0");

    await expect(
      scoreboardStat(page, "Extras")
    ).toHaveText("5");

    await expect(
      scoreboardStat(page, "Remaining Balls")
    ).toHaveText("7");

    await expect(
      scoreboardStat(page, "Run Rate")
    ).toHaveText("16.80");

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(7);

    expect(
      deliveries.map(
        (delivery) => delivery.isLegalDelivery
      )
    ).toEqual([
      true,
      false,
      false,
      true,
      true,
      true,
      true,
    ]);

    expect(
      deliveries.map(
        (delivery) =>
          delivery.legalBallsBefore
      )
    ).toEqual([
      0,
      1,
      1,
      1,
      2,
      3,
      4,
    ]);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    expect(scorecard.extras).toEqual({
      wides: 1,
      noBalls: 1,
      byes: 2,
      legByes: 1,
      total: 5,
    });

    const firstBatter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.playersA[0]._id
    );

    const secondBatter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.playersA[1]._id
    );

    expect(firstBatter.runs).toBe(5);
    expect(firstBatter.balls).toBe(2);
    expect(firstBatter.fours).toBe(1);

    expect(secondBatter.runs).toBe(4);
    expect(secondBatter.balls).toBe(4);
    expect(secondBatter.fours).toBe(1);

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.runs).toBe(11);
    expect(bowler.legalBalls).toBe(5);
    expect(bowler.wides).toBe(1);
    expect(bowler.noBalls).toBe(1);
    expect(bowler.economy).toBe(13.2);

    const recent = page.getByRole("list", {
      name: "Last six recorded deliveries",
      exact: true,
    });

    await expect(
      recent.locator(".delivery-token")
    ).toHaveText([
      "1Wd",
      "4 + 1Nb",
      "0",
      "2B",
      "1LB",
      "4",
    ]);

    await expect(
      recent.locator(".recent-ball-label")
    ).toHaveText([
      "0.2",
      "0.2",
      "0.2",
      "0.3",
      "0.4",
      "0.5",
    ]);

    await expect(
      page.getByText(
        "7 recorded deliveries",
        { exact: true }
      )
    ).toBeVisible();

    await page.reload();

    await expect(
      page.locator(
        ".scorer-scoreboard-score"
      )
    ).toHaveText("14/0");

    await expect(
      page.getByText(
        "7 recorded deliveries",
        { exact: true }
      )
    ).toBeVisible();
  });

  test("rejects unsupported extras and delivery combinations without mutating the innings", async ({
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const endpoint =
      `/api/innings/${fixture.innings._id}/deliveries`;

    const cases = [
      {
        data: {
          extras: null,
        },

        message: "Invalid extras object",
      },

      {
        data: {
          extras: {
            penalty: 1,
          },
        },

        message: "Unsupported extras type",
      },

      {
        data: {
          extras: {
            byes: -1,
          },
        },

        message: "Invalid extra runs",
      },

      {
        data: {
          extras: {
            legByes: 1.5,
          },
        },

        message: "Invalid extra runs",
      },

      {
        data: {
          extras: {
            wides: 2,
          },
        },

        message:
          "Unsupported delivery combination",
      },

      {
        data: {
          extras: {
            noBalls: 2,
          },
        },

        message:
          "Unsupported delivery combination",
      },

      {
        data: {
          extras: {
            wides: 1,
            noBalls: 1,
          },
        },

        message:
          "Unsupported delivery combination",
      },

      {
        data: {
          runsOffBat: 2,

          extras: {
            byes: 1,
          },
        },

        message:
          "Unsupported delivery combination",
      },

      {
        data: {
          runsOffBat: 1,

          extras: {
            legByes: 2,
          },
        },

        message:
          "Unsupported delivery combination",
      },
    ];

    for (const invalidCase of cases) {
      const response = await request.post(
        endpoint,
        {
          data: {
            clientEventId: randomUUID(),
            runsOffBat: 0,
            boundary: 0,
            wicket: null,

            ...invalidCase.data,
          },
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
    expect(saved.extras).toBe(0);
    expect(saved.legalBalls).toBe(0);
    expect(saved.wickets).toBe(0);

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
});