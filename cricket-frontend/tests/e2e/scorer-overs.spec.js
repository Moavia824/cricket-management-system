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

async function prepareInnings(request, overs = 2) {
  const fixture = await createScoringFixture(request, {
    overs,
  });

  const started = await startScoringFixture(request, fixture);

  return setupScoringFixture(request, started);
}

function currentPlayer(page, label) {
  return page
    .locator(".scorer-current-player")
    .filter({
      has: page.getByText(label, { exact: true }),
    })
    .locator("strong");
}

function nextBowlerCard(page) {
  return page.locator(".next-player-card").filter({
    has: page.getByRole("heading", {
      name: "Select Next Bowler",
      exact: true,
    }),
  });
}

function nextBatsmanCard(page) {
  return page.locator(".next-player-card").filter({
    has: page.getByRole("heading", {
      name: "Select Next Batsman",
      exact: true,
    }),
  });
}

async function selectNextBowler(page, inningsId, player) {
  const card = nextBowlerCard(page);

  await card.getByLabel("Bowler", {
    exact: true,
  }).selectOption(player._id);

  page.once("dialog", (dialog) => dialog.accept());

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/bowler` &&
        response.request().method() === "POST",
    ),

    card.getByRole("button", {
      name: "Confirm Next Bowler",
      exact: true,
    }).click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.currentBowler).toBe(player._id);

  await expect(currentPlayer(page, "Bowler"))
    .toHaveText(player.name);

  await expect(card).toHaveCount(0);

  return body.data;
}

async function recordDotBalls(page, inningsId, count) {
  let result;

  for (let index = 0; index < count; index += 1) {
    result = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );
  }

  return result;
}

async function recordApiDotBalls(request, inningsId, count) {
  for (let index = 0; index < count; index += 1) {
    const response = await request.post(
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

    expect(response.status()).toBe(201);

    const body = await response.json();

    expect(body.success).toBe(true);
  }
}

async function expectBowlerRejection(
  request,
  inningsId,
  bowler,
  status,
  message,
) {
  const response = await request.post(
    `/api/innings/${inningsId}/bowler`,
    {
      data: { bowler },
    },
  );

  expect(response.status()).toBe(status);

  const body = await response.json();

  expect(body.success).toBe(false);
  expect(body.message).toBe(message);
}

// --------------------------------------------------
// Test suite
// --------------------------------------------------

test.describe("Over Completion and Bowler Selection", () => {
  test.setTimeout(120000);

  // TEST 1

  test("completes an over only after six legal deliveries", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;
    const inningsPath = `/api/innings/${inningsId}`;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const fiveBalls = await recordDotBalls(
      page,
      inningsId,
      5,
    );

    expect(fiveBalls.innings.legalBalls).toBe(5);
    expect(fiveBalls.overs).toBe("0.5");
    expect(fiveBalls.overCompleted).toBe(false);

    await page.getByRole("button", {
      name: "Wide",
      exact: true,
    }).click();

    const wide = await recordScoringDelivery(
      page,
      inningsId,
      "Record Wide (+1)",
    );

    expect(wide.innings.totalRuns).toBe(1);
    expect(wide.innings.legalBalls).toBe(5);
    expect(wide.overs).toBe("0.5");
    expect(wide.overCompleted).toBe(false);

    await expect(nextBowlerCard(page)).toHaveCount(0);

    const sixthBall = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(sixthBall.innings.legalBalls).toBe(6);
    expect(sixthBall.overs).toBe("1.0");
    expect(sixthBall.overCompleted).toBe(true);

    expect(sixthBall.innings.currentBowler).toBeNull();

    expect(sixthBall.innings.currentStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    expect(sixthBall.innings.currentNonStriker).toBe(
      fixture.openingPlayers.striker,
    );

    await expect(nextBowlerCard(page)).toBeVisible();

    await expect(currentPlayer(page, "Bowler"))
      .toHaveText("Not selected");

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toHaveCount(0);

    const deliveries = await readScoringResource(
      request,
      `${inningsPath}/deliveries`,
    );

    expect(deliveries).toHaveLength(7);

    expect(
      deliveries.filter(
        (delivery) => delivery.isLegalDelivery,
      ),
    ).toHaveLength(6);

    // Select a different bowler.

    const nextBowler = fixture.playersB[1];

    await selectNextBowler(
      page,
      inningsId,
      nextBowler,
    );

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toBeVisible();

    const nextDelivery = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(nextDelivery.overs).toBe("1.1");
    expect(nextDelivery.ballEvent.legalBallsBefore).toBe(6);
    expect(nextDelivery.ballEvent.bowler).toBe(
      nextBowler._id,
    );
  });

  // TEST 2

  test("rotates strike correctly when a single is recorded on the sixth ball", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);
    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await recordDotBalls(page, inningsId, 5);

    const result = await recordScoringDelivery(
      page,
      inningsId,
      "Record 1 non-boundary runs",
    );

    expect(result.innings.totalRuns).toBe(1);
    expect(result.innings.legalBalls).toBe(6);
    expect(result.overs).toBe("1.0");
    expect(result.overCompleted).toBe(true);

    // Single rotates strike once.
    // Over completion rotates strike again.

    expect(result.innings.currentStriker).toBe(
      fixture.openingPlayers.striker,
    );

    expect(result.innings.currentNonStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    expect(result.innings.currentBowler).toBeNull();

    await expect(currentPlayer(page, "Striker"))
      .toHaveText(fixture.playersA[0].name);

    await expect(currentPlayer(page, "Non-Striker"))
      .toHaveText(fixture.playersA[1].name);

    await expect(nextBowlerCard(page)).toBeVisible();
  });

  // TEST 3

  test("rejects invalid bowler changes and consecutive overs", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request, 3);
    const inningsId = fixture.innings._id;

    const previousBowler = fixture.playersB[0];
    const eligibleBowler = fixture.playersB[1];

    // A new bowler cannot replace an active bowler.

    await expectBowlerRejection(
      request,
      inningsId,
      eligibleBowler._id,
      409,
      "Bowler already selected for this over",
    );

    // Prepare one completed over.

    await recordApiDotBalls(
      request,
      inningsId,
      6,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const card = nextBowlerCard(page);

    await expect(card).toBeVisible();

    const select = card.getByLabel("Bowler", {
      exact: true,
    });

    const confirmButton = card.getByRole("button", {
      name: "Confirm Next Bowler",
      exact: true,
    });

    await expect(confirmButton).toBeDisabled();

    const previousOption = select.locator(
      `option[value="${previousBowler._id}"]`,
    );

    await expect(previousOption).toBeDisabled();

    await expect(previousOption)
      .toContainText("Previous over");

    // Backend must also reject the previous bowler.

    await expectBowlerRejection(
      request,
      inningsId,
      previousBowler._id,
      400,
      "Same bowler cannot bowl consecutive overs",
    );

    // Reject a player from the batting team.

    await expectBowlerRejection(
      request,
      inningsId,
      fixture.playersA[2]._id,
      400,
      "Bowler must belong to the bowling Playing XI",
    );

    await expectBowlerRejection(
      request,
      inningsId,
      "invalid-id",
      400,
      "Valid bowler ID is required",
    );

    // Cancel the selection confirmation.

    await select.selectOption(eligibleBowler._id);

    await expect(confirmButton).toBeEnabled();

    page.once("dialog", (dialog) => dialog.dismiss());

    await confirmButton.click();

    const unchanged = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(unchanged.currentBowler).toBeNull();
    expect(unchanged.legalBalls).toBe(6);

    await expect(card).toBeVisible();

    // Confirm a valid selection.

    await selectNextBowler(
      page,
      inningsId,
      eligibleBowler,
    );
  });

  // TEST 4

  test("prevents a bowler from exceeding the maximum bowling quota", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request, 3);
    const inningsId = fixture.innings._id;

    const firstBowler = fixture.playersB[0];
    const secondBowler = fixture.playersB[1];
    const thirdBowler = fixture.playersB[2];

    // First over.

    await recordApiDotBalls(
      request,
      inningsId,
      6,
    );

    const selectionResponse = await request.post(
      `/api/innings/${inningsId}/bowler`,
      {
        data: {
          bowler: secondBowler._id,
        },
      },
    );

    expect(selectionResponse.status()).toBe(200);
    expect(
      (await selectionResponse.json()).success,
    ).toBe(true);

    // Second over.

    await recordApiDotBalls(
      request,
      inningsId,
      6,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const card = nextBowlerCard(page);

    await expect(card).toBeVisible();

    const select = card.getByLabel("Bowler", {
      exact: true,
    });

    const firstOption = select.locator(
      `option[value="${firstBowler._id}"]`,
    );

    const secondOption = select.locator(
      `option[value="${secondBowler._id}"]`,
    );

    const thirdOption = select.locator(
      `option[value="${thirdBowler._id}"]`,
    );

    // First bowler has exhausted the quota.

    await expect(firstOption).toBeDisabled();

    await expect(firstOption)
      .toContainText("1.0 / 1 overs");

    await expect(firstOption)
      .toContainText("Maximum overs reached");

    // Second bowler cannot bowl consecutive overs.

    await expect(secondOption).toBeDisabled();

    await expect(secondOption)
      .toContainText("Previous over");

    // Third bowler can bowl.

    await expect(thirdOption).toBeEnabled();

    await expect(thirdOption)
      .toContainText("0.0 / 1 overs");

    // Verify backend enforcement.

    await expectBowlerRejection(
      request,
      inningsId,
      firstBowler._id,
      400,
      "Bowler has reached the maximum overs limit",
    );

    // Select the third bowler.

    await selectNextBowler(
      page,
      inningsId,
      thirdBowler,
    );

    const result = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(result.overs).toBe("2.1");

    expect(result.ballEvent.bowler).toBe(
      thirdBowler._id,
    );
  });

  // TEST 5

  test("requires both a new batsman and bowler after a sixth-ball wicket", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);
    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await recordDotBalls(page, inningsId, 5);

    await page.getByRole("button", {
      name: "Wicket",
      exact: true,
    }).click();

    await page.getByLabel("Dismissal Type")
      .selectOption("BOWLED");

    page.once("dialog", (dialog) => dialog.accept());

    const result = await recordScoringDelivery(
      page,
      inningsId,
      "Confirm Wicket",
    );

    expect(result.innings.wickets).toBe(1);
    expect(result.innings.legalBalls).toBe(6);
    expect(result.overCompleted).toBe(true);

    expect(result.innings.currentBowler).toBeNull();

    expect(result.innings.currentStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    expect(result.innings.currentNonStriker).toBeNull();

    await expect(nextBatsmanCard(page)).toBeVisible();

    await expect(nextBowlerCard(page)).toBeVisible();

    const battingCard = nextBatsmanCard(page);

    const batsmanSelect = battingCard.getByLabel(
      "Non-Striker",
      { exact: true },
    );

    const dismissedOption = batsmanSelect.locator(
      `option[value="${fixture.openingPlayers.striker}"]`,
    );

    await expect(dismissedOption).toBeDisabled();

    await expect(dismissedOption)
      .toContainText("Dismissed");

    const replacement = fixture.playersA[2];

    await batsmanSelect.selectOption(replacement._id);

    page.once("dialog", (dialog) => dialog.accept());

    const [batsmanResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/innings/${inningsId}/batsman` &&
          response.request().method() === "POST",
      ),

      battingCard.getByRole("button", {
        name: "Confirm Next Batsman",
        exact: true,
      }).click(),
    ]);

    expect(batsmanResponse.status()).toBe(200);

    const batsmanBody = await batsmanResponse.json();

    expect(batsmanBody.success).toBe(true);

    expect(batsmanBody.data.currentNonStriker).toBe(
      replacement._id,
    );

    await expect(currentPlayer(page, "Non-Striker"))
      .toHaveText(replacement.name);

    // Scoring must remain unavailable.

    await expect(nextBatsmanCard(page)).toHaveCount(0);
    await expect(nextBowlerCard(page)).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toHaveCount(0);

    const replacementBowler = fixture.playersB[1];

    await selectNextBowler(
      page,
      inningsId,
      replacementBowler,
    );

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toBeVisible();

    const nextBall = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(nextBall.overs).toBe("1.1");
    expect(nextBall.innings.wickets).toBe(1);

    expect(nextBall.ballEvent.striker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    expect(nextBall.ballEvent.nonStriker).toBe(
      replacement._id,
    );

    expect(nextBall.ballEvent.bowler).toBe(
      replacementBowler._id,
    );
  });

  // TEST 6

  test("displays innings completion instead of bowler selection after the final over", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request, 1);
    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const result = await recordDotBalls(
      page,
      inningsId,
      6,
    );

    expect(result.innings.legalBalls).toBe(6);
    expect(result.overs).toBe("1.0");
    expect(result.remainingBalls).toBe(0);
    expect(result.overCompleted).toBe(true);
    expect(result.readyToComplete).toBe(true);

    await expect(
      page.getByRole("heading", {
        name: "First Innings Ready to Complete",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText("Maximum overs completed", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Complete First Innings",
        exact: true,
      }),
    ).toBeEnabled();

    await expect(nextBowlerCard(page)).toHaveCount(0);

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toHaveCount(0);

    await expectBowlerRejection(
      request,
      inningsId,
      fixture.playersB[1]._id,
      409,
      "Innings is not available for bowling",
    );

    const innings = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(innings.legalBalls).toBe(6);
    expect(innings.currentBowler).toBeNull();
    expect(innings.status).toBe("IN_PROGRESS");
  });
});