import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
  readScoringResource,
  recordScoringDelivery,
} from "./helpers/scoringData.js";

// --------------------------------------------------
// Test helpers
// --------------------------------------------------

async function prepareMatch(request, overs = 1) {
  const fixture = await createScoringFixture(request, {
    overs,
  });

  const started = await startScoringFixture(
    request,
    fixture,
  );

  return setupScoringFixture(request, started);
}

async function recordApiDelivery(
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

async function recordApiDotBalls(
  request,
  inningsId,
  count,
) {
  let result;

  for (let index = 0; index < count; index += 1) {
    result = await recordApiDelivery(
      request,
      inningsId,
    );
  }

  return result;
}

async function finishFirstOver(request, fixture) {
  const inningsId = fixture.innings._id;

  // Score four runs from the first ball.

  await recordApiDelivery(request, inningsId, {
    runsOffBat: 4,
    boundary: 4,
  });

  // Five dot balls complete the one-over innings.

  const result = await recordApiDotBalls(
    request,
    inningsId,
    5,
  );

  expect(result.innings.totalRuns).toBe(4);
  expect(result.innings.legalBalls).toBe(6);
  expect(result.readyToComplete).toBe(true);

  return result;
}

async function prepareChase(
  request,
  { setupPlayers = true } = {},
) {
  const fixture = await prepareMatch(request);

  await finishFirstOver(request, fixture);

  const response = await request.post(
    `/api/innings/${fixture.innings._id}/complete`,
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  const { firstInnings, secondInnings } = body.data;

  expect(firstInnings.status).toBe("COMPLETED");
  expect(secondInnings.target).toBe(5);

  if (setupPlayers) {
    const setupResponse = await request.post(
      `/api/innings/${secondInnings._id}/setup`,
      {
        data: {
          striker: fixture.playersB[0]._id,
          nonStriker: fixture.playersB[1]._id,
          bowler: fixture.playersA[0]._id,
        },
      },
    );

    expect(setupResponse.status()).toBe(200);

    expect(
      (await setupResponse.json()).success,
    ).toBe(true);
  }

  return {
    ...fixture,
    firstInnings,
    secondInnings,
  };
}

function completionCard(page) {
  return page.locator(".scoring-ready-card");
}

async function expectScore(page, score, overs, limit) {
  const scoreboard = page.locator(".scorer-scoreboard");

  await expect(
    scoreboard.locator(".scorer-scoreboard-score"),
  ).toHaveText(score);

  await expect(
    scoreboard.getByText(
      `${overs} / ${limit} overs`,
      { exact: true },
    ),
  ).toBeVisible();
}

async function expectStat(page, label, value) {
  const stat = page
    .locator(".scorer-scoreboard-stats > div")
    .filter({
      has: page.getByText(label, {
        exact: true,
      }),
    });

  await expect(stat.locator("strong"))
    .toHaveText(String(value));
}

async function confirmCompletion(
  page,
  inningsId,
  buttonName,
) {
  page.once("dialog", (dialog) => dialog.accept());

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/complete` &&
        response.request().method() === "POST",
    ),

    completionCard(page).getByRole("button", {
      name: buttonName,
      exact: true,
    }).click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function expectCompletedMatch(
  page,
  request,
  matchId,
  expectedResult,
) {
  await expect(
    page.getByRole("heading", {
      name: "Match Completed",
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.locator(".summary-result"),
  ).toHaveText(expectedResult);

  await expect(
    page.getByRole("heading", {
      name: "Record Delivery",
      exact: true,
    }),
  ).toHaveCount(0);

  await expect(
    page.getByRole("button", {
      name: "Undo Last Delivery",
      exact: true,
    }),
  ).toHaveCount(0);

  const scorecard = await readScoringResource(
    request,
    `/api/matches/${matchId}/scorecard`,
  );

  expect(scorecard.match.status).toBe("COMPLETED");

  expect(scorecard.innings).toHaveLength(2);

  expect(
    scorecard.innings.every(
      (innings) => innings.status === "COMPLETED",
    ),
  ).toBe(true);

  return scorecard;
}

// --------------------------------------------------
// Test suite
// --------------------------------------------------

test.describe("Innings Completion and Match Results", () => {
  test.setTimeout(120000);

  // TEST 1

  test("rejects premature innings completion", async ({
    page,
    request,
  }) => {
    const fixture = await prepareMatch(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await recordScoringDelivery(
      page,
      inningsId,
      "Record 1 non-boundary runs",
    );

    await expectScore(page, "1/0", "0.1", 1);

    await expect(completionCard(page)).toHaveCount(0);

    await expect(
      page.getByRole("button", {
        name: "Complete First Innings",
        exact: true,
      }),
    ).toHaveCount(0);

    // The backend must reject premature completion.

    const response = await request.post(
      `/api/innings/${inningsId}/complete`,
    );

    expect(response.status()).toBe(409);

    const body = await response.json();

    expect(body.success).toBe(false);

    expect(body.message).toBe(
      "Innings cannot be completed yet",
    );

    const innings = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(innings.status).toBe("IN_PROGRESS");
    expect(innings.totalRuns).toBe(1);
    expect(innings.legalBalls).toBe(1);

    const scorecard = await readScoringResource(
      request,
      `/api/matches/${fixture.match._id}/scorecard`,
    );

    expect(scorecard.match.status).toBe("LIVE");
    expect(scorecard.innings).toHaveLength(1);
  });

  // TEST 2

  test("completes the first innings and automatically creates the second innings", async ({
    page,
    request,
  }) => {
    const fixture = await prepareMatch(request);

    const inningsId = fixture.innings._id;

    const finalDelivery = await finishFirstOver(
      request,
      fixture,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await expectScore(page, "4/0", "1.0", 1);

    await expect(
      page.getByRole("heading", {
        name: "First Innings Ready to Complete",
        exact: true,
      }),
    ).toBeVisible();

    await expect(completionCard(page))
      .toContainText("Maximum overs completed");

    await expect(completionCard(page))
      .toContainText("5 runs");

    await expect(completionCard(page))
      .toContainText(fixture.teamB.name);

    // Cancel completion confirmation first.

    page.once("dialog", (dialog) => dialog.dismiss());

    await completionCard(page).getByRole("button", {
      name: "Complete First Innings",
      exact: true,
    }).click();

    const unchanged = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(unchanged.status).toBe("IN_PROGRESS");

    await expect(completionCard(page)).toBeVisible();

    // Confirm completion.

    const result = await confirmCompletion(
      page,
      inningsId,
      "Complete First Innings",
    );

    expect(result.firstInnings._id).toBe(inningsId);
    expect(result.firstInnings.status).toBe("COMPLETED");
    expect(result.firstInnings.totalRuns).toBe(4);

    const second = result.secondInnings;

    expect(second.inningsNumber).toBe(2);
    expect(second.status).toBe("IN_PROGRESS");

    expect(second.target).toBe(5);
    expect(second.totalRuns).toBe(0);
    expect(second.wickets).toBe(0);
    expect(second.legalBalls).toBe(0);
    expect(second.extras).toBe(0);
    expect(second.oversLimit).toBe(1);

    expect(second.battingTeam).toBe(fixture.teamB._id);
    expect(second.bowlingTeam).toBe(fixture.teamA._id);

    expect(second.currentStriker).toBeNull();
    expect(second.currentNonStriker).toBeNull();
    expect(second.currentBowler).toBeNull();

    await expect(
      page.locator(".scorer-scoreboard")
        .getByRole("heading", {
          name: "Innings 2",
          exact: true,
        }),
    ).toBeVisible();

    await expectScore(page, "0/0", "0.0", 1);

    await expectStat(page, "Target", 5);

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        "First innings completed successfully",
        { exact: true },
      ),
    ).toBeVisible();

    // Duplicate completion must not create another innings.

    const duplicate = await request.post(
      `/api/innings/${inningsId}/complete`,
    );

    expect(duplicate.status()).toBe(409);

    expect((await duplicate.json()).message).toBe(
      "Innings is already completed",
    );

    // A completed innings must not allow undo.

    const undoResponse = await request.post(
      `/api/innings/${inningsId}/undo`,
      {
        data: {
          clientEventId:
            finalDelivery.ballEvent.clientEventId,
        },
      },
    );

    expect(undoResponse.status()).toBe(409);

    expect((await undoResponse.json()).message).toBe(
      "Innings is not in progress",
    );

    // Match must remain LIVE during the chase.

    const scorecard = await readScoringResource(
      request,
      `/api/matches/${fixture.match._id}/scorecard`,
    );

    expect(scorecard.match.status).toBe("LIVE");
    expect(scorecard.innings).toHaveLength(2);
  });

  // TEST 3

  test("calculates the chase target and required run rate correctly", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request, {
      setupPlayers: false,
    });

    const inningsId = fixture.secondInnings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await expectScore(page, "0/0", "0.0", 1);

    await expectStat(page, "Target", 5);
    await expectStat(page, "Runs Required", 5);
    await expectStat(page, "Required Run Rate", "5.00");
    await expectStat(page, "Remaining Balls", 6);

    // Select opening players for the chasing team.

    const openingCard = page.locator(
      ".opening-players-card",
    );

    await openingCard.getByLabel("Striker", {
      exact: true,
    }).selectOption(fixture.playersB[0]._id);

    await openingCard.getByLabel("Non-Striker", {
      exact: true,
    }).selectOption(fixture.playersB[1]._id);

    await openingCard.getByLabel("Opening Bowler", {
      exact: true,
    }).selectOption(fixture.playersA[0]._id);

    page.once("dialog", (dialog) => dialog.accept());

    const [setupResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/innings/${inningsId}/setup` &&
          response.request().method() === "POST",
      ),

      openingCard.getByRole("button", {
        name: "Confirm Opening Players",
        exact: true,
      }).click(),
    ]);

    expect(setupResponse.status()).toBe(200);

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toBeVisible();

    // Two runs from the first legal delivery.

    await recordScoringDelivery(
      page,
      inningsId,
      "Record 2 non-boundary runs",
    );

    await expectScore(page, "2/0", "0.1", 1);

    await expectStat(page, "Target", 5);
    await expectStat(page, "Runs Required", 3);
    await expectStat(page, "Remaining Balls", 5);
    await expectStat(page, "Run Rate", "12.00");

    // Required rate = (3 × 6) / 5.

    await expectStat(page, "Required Run Rate", "3.60");

    // A wide reduces required runs without using a ball.

    await page.getByRole("button", {
      name: "Wide",
      exact: true,
    }).click();

    await recordScoringDelivery(
      page,
      inningsId,
      "Record Wide (+1)",
    );

    await expectScore(page, "3/0", "0.1", 1);

    await expectStat(page, "Runs Required", 2);
    await expectStat(page, "Remaining Balls", 5);
    await expectStat(page, "Extras", 1);

    // Required rate = (2 × 6) / 5.

    await expectStat(page, "Required Run Rate", "2.40");

    await expectStat(page, "Target", 5);

    const innings = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(innings.totalRuns).toBe(3);
    expect(innings.legalBalls).toBe(1);
    expect(innings.target).toBe(5);
    expect(innings.status).toBe("IN_PROGRESS");
  });

  // TEST 4

  test("completes a successful run chase and declares the winner by wickets", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request);

    const inningsId = fixture.secondInnings._id;

    // Record one wicket before the chase is completed.

    const wicket = await recordApiDelivery(
      request,
      inningsId,
      {
        wicket: {
          kind: "BOWLED",
          playerOut: fixture.playersB[0]._id,
          fielder: null,
        },
      },
    );

    expect(wicket.innings.wickets).toBe(1);

    const replacement = await request.post(
      `/api/innings/${inningsId}/batsman`,
      {
        data: {
          player: fixture.playersB[2]._id,
        },
      },
    );

    expect(replacement.status()).toBe(200);

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    // Target is five. A six completes the chase.

    const winningDelivery = await recordScoringDelivery(
      page,
      inningsId,
      "Six (6)",
    );

    expect(winningDelivery.innings.totalRuns).toBe(6);
    expect(winningDelivery.innings.wickets).toBe(1);
    expect(winningDelivery.innings.legalBalls).toBe(2);
    expect(winningDelivery.readyToComplete).toBe(true);

    await expectScore(page, "6/1", "0.2", 1);

    await expectStat(page, "Runs Required", 0);

    await expect(
      page.getByRole("heading", {
        name: "Match Ready to Complete",
        exact: true,
      }),
    ).toBeVisible();

    await expect(completionCard(page))
      .toContainText("Target achieved");

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toHaveCount(0);

    // Confirm official match completion.

    const result = await confirmCompletion(
      page,
      inningsId,
      "Complete Match",
    );

    expect(result.match.status).toBe("COMPLETED");
    expect(result.match.completedAt).toBeTruthy();

    expect(result.secondInnings.status).toBe("COMPLETED");

    expect(result.result.type).toBe("WIN");
    expect(result.result.winnerTeam).toBe(
      fixture.teamB._id,
    );

    expect(result.result.margin).toBe(9);
    expect(result.result.marginType).toBe("WICKETS");

    const resultText =
      `${fixture.teamB.name} won by 9 wickets`;

    await expectCompletedMatch(
      page,
      request,
      fixture.match._id,
      resultText,
    );

    // Further deliveries must be rejected.

    const deliveryResponse = await request.post(
      `/api/innings/${inningsId}/deliveries`,
      {
        data: {
          clientEventId: randomUUID(),
          runsOffBat: 0,
          boundary: 0,
          extras: {},
          wicket: null,
        },
      },
    );

    expect(deliveryResponse.status()).toBe(409);

    expect((await deliveryResponse.json()).message).toBe(
      "Innings is not in progress",
    );

    // Verify the public scorecard receives the result.

    await page.getByRole("link", {
      name: "View Public Scorecard",
      exact: true,
    }).click();

    await expect(page).toHaveURL(
      new RegExp(`/matches/${fixture.match._id}$`),
    );

    await expect(
      page.locator(".summary-result"),
    ).toHaveText(resultText);
  });

  // TEST 5

  test("declares the defending team the winner by runs", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request);

    const inningsId = fixture.secondInnings._id;

    // First innings: 4 runs.
    // Second innings: 2 runs.

    await recordApiDelivery(request, inningsId, {
      runsOffBat: 2,
    });

    await recordApiDotBalls(
      request,
      inningsId,
      4,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const finalDelivery = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(finalDelivery.innings.totalRuns).toBe(2);
    expect(finalDelivery.innings.legalBalls).toBe(6);
    expect(finalDelivery.readyToComplete).toBe(true);

    await expect(completionCard(page))
      .toContainText("Maximum overs completed");

    const result = await confirmCompletion(
      page,
      inningsId,
      "Complete Match",
    );

    expect(result.result.type).toBe("WIN");

    expect(result.result.winnerTeam).toBe(
      fixture.teamA._id,
    );

    expect(result.result.margin).toBe(2);
    expect(result.result.marginType).toBe("RUNS");

    await expectCompletedMatch(
      page,
      request,
      fixture.match._id,
      `${fixture.teamA.name} won by 2 runs`,
    );
  });

  // TEST 6

  test("declares a tie when both teams finish with equal scores", async ({
    page,
    request,
  }) => {
    const fixture = await prepareChase(request);

    const inningsId = fixture.secondInnings._id;

    // Both teams finish with four runs.

    await recordApiDelivery(request, inningsId, {
      runsOffBat: 4,
      boundary: 4,
    });

    await recordApiDotBalls(
      request,
      inningsId,
      4,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const finalDelivery = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(finalDelivery.innings.totalRuns).toBe(4);
    expect(finalDelivery.innings.legalBalls).toBe(6);

    expect(finalDelivery.readyToComplete).toBe(true);

    const result = await confirmCompletion(
      page,
      inningsId,
      "Complete Match",
    );

    expect(result.result.type).toBe("TIE");
    expect(result.result.winnerTeam).toBeNull();
    expect(result.result.margin).toBe(0);
    expect(result.result.marginType).toBeNull();

    expect(result.match.status).toBe("COMPLETED");

    await expectCompletedMatch(
      page,
      request,
      fixture.match._id,
      "Match tied",
    );

    // Duplicate match completion must be rejected.

    const duplicate = await request.post(
      `/api/innings/${inningsId}/complete`,
    );

    expect(duplicate.status()).toBe(409);

    expect((await duplicate.json()).message).toBe(
      "Innings is already completed",
    );
  });

  // TEST 7

  test("allows innings completion when the batting team is all out before the overs limit", async ({
    page,
    request,
  }) => {
    const fixture = await prepareMatch(request, 2);

    const inningsId = fixture.innings._id;

    let state = fixture.innings;

    // Prepare nine wickets using the real backend.
    // Select replacement players after each wicket.

    for (let index = 0; index < 9; index += 1) {
      const result = await recordApiDelivery(
        request,
        inningsId,
        {
          wicket: {
            kind: "BOWLED",
            playerOut: state.currentStriker,
            fielder: null,
          },
        },
      );

      state = result.innings;

      expect(state.wickets).toBe(index + 1);

      const remainingBatsman = fixture.playersA.find(
        (player) =>
          !state.dismissedPlayers.includes(player._id) &&
          player._id !== state.currentStriker &&
          player._id !== state.currentNonStriker,
      );

      expect(remainingBatsman).toBeTruthy();

      const batsmanResponse = await request.post(
        `/api/innings/${inningsId}/batsman`,
        {
          data: {
            player: remainingBatsman._id,
          },
        },
      );

      expect(batsmanResponse.status()).toBe(200);

      const batsmanBody = await batsmanResponse.json();

      expect(batsmanBody.success).toBe(true);

      state = batsmanBody.data;

      // Change bowler after the sixth legal delivery.

      if (!state.currentBowler) {
        const bowlerResponse = await request.post(
          `/api/innings/${inningsId}/bowler`,
          {
            data: {
              bowler: fixture.playersB[1]._id,
            },
          },
        );

        expect(bowlerResponse.status()).toBe(200);

        const bowlerBody = await bowlerResponse.json();

        expect(bowlerBody.success).toBe(true);

        state = bowlerBody.data;
      }
    }

    expect(state.wickets).toBe(9);
    expect(state.legalBalls).toBe(9);

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await expectScore(page, "0/9", "1.3", 2);

    // Record the tenth wicket using the scorer UI.

    await page.getByRole("button", {
      name: "Wicket",
      exact: true,
    }).click();

    await page.getByLabel("Dismissal Type")
      .selectOption("BOWLED");

    page.once("dialog", (dialog) => dialog.accept());

    const allOut = await recordScoringDelivery(
      page,
      inningsId,
      "Confirm Wicket",
    );

    expect(allOut.innings.wickets).toBe(10);
    expect(allOut.innings.legalBalls).toBe(10);
    expect(allOut.readyToComplete).toBe(true);

    await expectScore(page, "0/10", "1.4", 2);

    await expect(
      page.getByRole("heading", {
        name: "First Innings Ready to Complete",
        exact: true,
      }),
    ).toBeVisible();

    await expect(completionCard(page))
      .toContainText("Batting team all out");

    await expect(
      page.getByRole("heading", {
        name: "Select Next Batsman",
        exact: true,
      }),
    ).toHaveCount(0);

    const result = await confirmCompletion(
      page,
      inningsId,
      "Complete First Innings",
    );

    expect(result.firstInnings.status).toBe("COMPLETED");
    expect(result.firstInnings.wickets).toBe(10);
    expect(result.firstInnings.legalBalls).toBe(10);

    expect(result.secondInnings.target).toBe(1);
    expect(result.secondInnings.status).toBe("IN_PROGRESS");

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      }),
    ).toBeVisible();

    await expectStat(page, "Target", 1);
  });
});