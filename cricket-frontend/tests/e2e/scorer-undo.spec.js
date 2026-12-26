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

  const started = await startScoringFixture(
    request,
    fixture,
  );

  return setupScoringFixture(request, started);
}

function historyCard(page) {
  return page.locator(".delivery-history");
}

function undoButton(page) {
  return historyCard(page).getByRole("button", {
    name: "Undo Last Delivery",
    exact: true,
  });
}

function currentPlayer(page, label) {
  return page
    .locator(".scorer-current-player")
    .filter({
      has: page.getByText(label, { exact: true }),
    })
    .locator("strong");
}

async function expectHistoryCount(page, count) {
  await expect(
    historyCard(page).getByText(
      `${count} recorded deliveries`,
      { exact: true },
    ),
  ).toBeVisible();
}

async function expectScore(page, score, overs, limit) {
  const scoreboard = page.locator(".scorer-scoreboard");

  await expect(
    scoreboard.locator(".scorer-scoreboard-score"),
  ).toHaveText(score);

  await expect(
    scoreboard.getByText(`${overs} / ${limit} overs`, {
      exact: true,
    }),
  ).toBeVisible();
}

async function undoLatestDelivery(page, inningsId) {
  page.once("dialog", (dialog) => dialog.accept());

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/undo` &&
        response.request().method() === "POST",
    ),

    undoButton(page).click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.ballEvent.isUndone).toBe(true);
  expect(body.data.ballEvent.undoneAt).toBeTruthy();
  expect(body.data.innings._id).toBe(inningsId);

  const { innings, overs } = body.data;

  await expectScore(
    page,
    `${innings.totalRuns}/${innings.wickets}`,
    overs,
    innings.oversLimit,
  );

  await expect(
    page.getByText("Delivery undone successfully", {
      exact: true,
    }),
  ).toBeVisible();

  return body.data;
}

async function readHistory(
  request,
  inningsId,
  includeUndone = false,
) {
  return readScoringResource(
    request,
    `/api/innings/${inningsId}/deliveries?includeUndone=${includeUndone}`,
  );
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

// --------------------------------------------------
// Test suite
// --------------------------------------------------

test.describe("Delivery History and Transactional Undo", () => {
  test.setTimeout(120000);

  // TEST 1

  test("disables undo when no deliveries have been recorded", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await expect(historyCard(page)).toBeVisible();

    await expectHistoryCount(page, 0);

    await expect(
      page.getByText("No deliveries recorded yet.", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(undoButton(page)).toBeDisabled();

    await expect(
      page.getByRole("heading", {
        name: "Recent Deliveries",
        exact: true,
      }),
    ).toHaveCount(0);

    await expect(
      page.getByRole("heading", {
        name: "Over-wise History",
        exact: true,
      }),
    ).toHaveCount(0);

    const deliveries = await readHistory(
      request,
      inningsId,
    );

    expect(deliveries).toHaveLength(0);

    await expectScore(page, "0/0", "0.0", 2);
  });

  // TEST 2

  test("displays the latest six deliveries and correct over-wise history", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    // First legal ball: single.

    await recordApiDelivery(request, inningsId, {
      runsOffBat: 1,
    });

    // Illegal delivery: wide.

    await recordApiDelivery(request, inningsId, {
      extras: {
        wides: 1,
      },
    });

    // Complete the remaining five legal balls.

    const completedOver = await recordApiDotBalls(
      request,
      inningsId,
      5,
    );

    expect(completedOver.overs).toBe("1.0");
    expect(completedOver.overCompleted).toBe(true);

    const bowlerResponse = await request.post(
      `/api/innings/${inningsId}/bowler`,
      {
        data: {
          bowler: fixture.playersB[1]._id,
        },
      },
    );

    expect(bowlerResponse.status()).toBe(200);

    expect(
      (await bowlerResponse.json()).success,
    ).toBe(true);

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    // Record one delivery in the second over via UI.

    await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    await expectHistoryCount(page, 8);

    await expectScore(page, "2/0", "1.1", 2);

    const recent = page.getByRole("list", {
      name: "Last six recorded deliveries",
    });

    await expect(
      recent.getByRole("listitem"),
    ).toHaveCount(6);

    await expect(
      recent.locator(".recent-ball-label"),
    ).toHaveText([
      "0.2",
      "0.3",
      "0.4",
      "0.5",
      "0.6",
      "1.1",
    ]);

    await expect(
      recent.locator(".delivery-token"),
    ).toHaveText([
      "0",
      "0",
      "0",
      "0",
      "0",
      "0",
    ]);

    const overGroups = page.locator(".delivery-over");

    await expect(overGroups).toHaveCount(2);

    // Latest over must appear first.

    await expect(
      overGroups.nth(0).locator("summary"),
    ).toContainText("Over 2 (Incomplete)");

    await expect(
      overGroups.nth(1).locator("summary"),
    ).toContainText("Over 1");

    const firstOver = overGroups.nth(1);
    const secondOver = overGroups.nth(0);

    await expect(
      firstOver.locator("summary"),
    ).toContainText("2R / 0W");

    await expect(
      secondOver.locator("summary"),
    ).toContainText("0R / 0W");

    // Expand first over.

    await firstOver.locator("summary").click();

    const historyItems = firstOver.locator(
      ".delivery-history-item",
    );

    await expect(historyItems).toHaveCount(7);

    await expect(
      historyItems.locator(".delivery-ball-number"),
    ).toHaveText([
      "0.1",
      "0.2",
      "0.2",
      "0.3",
      "0.4",
      "0.5",
      "0.6",
    ]);

    await expect(
      historyItems.locator(".delivery-token"),
    ).toHaveText([
      "1",
      "1Wd",
      "0",
      "0",
      "0",
      "0",
      "0",
    ]);

    await expect(
      historyItems.nth(1),
    ).toContainText("Illegal delivery");

    const deliveries = await readHistory(
      request,
      inningsId,
    );

    expect(deliveries).toHaveLength(8);

    expect(
      deliveries.filter(
        (delivery) => delivery.isLegalDelivery,
      ),
    ).toHaveLength(7);
  });

  // TEST 3

  test("restores runs, legal balls and strike after undoing a normal delivery", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await recordScoringDelivery(
      page,
      inningsId,
      "Four (4)",
    );

    const single = await recordScoringDelivery(
      page,
      inningsId,
      "Record 1 non-boundary runs",
    );

    expect(single.innings.totalRuns).toBe(5);
    expect(single.innings.legalBalls).toBe(2);

    expect(single.innings.currentStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    await expectHistoryCount(page, 2);

    // Cancel undo first.

    page.once("dialog", (dialog) => dialog.dismiss());

    await undoButton(page).click();

    await expectScore(page, "5/0", "0.2", 2);
    await expectHistoryCount(page, 2);

    const unchanged = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(unchanged.totalRuns).toBe(5);
    expect(unchanged.legalBalls).toBe(2);

    // Confirm undo.

    const undone = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(undone.ballEvent._id).toBe(
      single.ballEvent._id,
    );

    expect(undone.innings.totalRuns).toBe(4);
    expect(undone.innings.legalBalls).toBe(1);

    expect(undone.innings.currentStriker).toBe(
      fixture.openingPlayers.striker,
    );

    expect(undone.innings.currentNonStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    await expect(currentPlayer(page, "Striker"))
      .toHaveText(fixture.playersA[0].name);

    await expect(currentPlayer(page, "Non-Striker"))
      .toHaveText(fixture.playersA[1].name);

    await expectHistoryCount(page, 1);

    const activeHistory = await readHistory(
      request,
      inningsId,
    );

    expect(activeHistory).toHaveLength(1);

    expect(activeHistory[0].runsOffBat).toBe(4);

    const completeHistory = await readHistory(
      request,
      inningsId,
      true,
    );

    expect(completeHistory).toHaveLength(2);

    expect(completeHistory[1].isUndone).toBe(true);
    expect(completeHistory[1].undoneAt).toBeTruthy();

    // Undo the remaining boundary.

    await undoLatestDelivery(page, inningsId);

    await expectScore(page, "0/0", "0.0", 2);

    await expectHistoryCount(page, 0);
    await expect(undoButton(page)).toBeDisabled();

    await expect(
      page.getByText("No deliveries recorded yet.", {
        exact: true,
      }),
    ).toBeVisible();
  });

  // TEST 4

  test("correctly reverses legal and illegal extra deliveries", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    // Wide: one extra, zero legal balls.

    await page.getByRole("button", {
      name: "Wide",
      exact: true,
    }).click();

    await recordScoringDelivery(
      page,
      inningsId,
      "Record Wide (+1)",
    );

    // No-ball with boundary: five total runs.

    await page.getByRole("button", {
      name: "No Ball",
      exact: true,
    }).click();

    await recordScoringDelivery(
      page,
      inningsId,
      "No Ball + Four",
    );

    // Two byes: two extras, one legal ball.

    await page.getByRole("button", {
      name: "Byes",
      exact: true,
    }).click();

    const result = await recordScoringDelivery(
      page,
      inningsId,
      "Record 2 bye runs",
    );

    expect(result.innings.totalRuns).toBe(8);
    expect(result.innings.extras).toBe(4);
    expect(result.innings.legalBalls).toBe(1);

    await expectHistoryCount(page, 3);

    // Undo the byes.

    const byeUndo = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(byeUndo.innings.totalRuns).toBe(6);
    expect(byeUndo.innings.extras).toBe(2);
    expect(byeUndo.innings.legalBalls).toBe(0);
    expect(byeUndo.overs).toBe("0.0");

    await expectHistoryCount(page, 2);

    // Undo the no-ball and boundary together.

    const noBallUndo = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(noBallUndo.innings.totalRuns).toBe(1);
    expect(noBallUndo.innings.extras).toBe(1);
    expect(noBallUndo.innings.legalBalls).toBe(0);

    // Undo the wide.

    const wideUndo = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(wideUndo.innings.totalRuns).toBe(0);
    expect(wideUndo.innings.extras).toBe(0);
    expect(wideUndo.innings.legalBalls).toBe(0);

    expect(wideUndo.innings.currentStriker).toBe(
      fixture.openingPlayers.striker,
    );

    await expectHistoryCount(page, 0);
    await expect(undoButton(page)).toBeDisabled();

    const active = await readHistory(
      request,
      inningsId,
    );

    expect(active).toHaveLength(0);

    const all = await readHistory(
      request,
      inningsId,
      true,
    );

    expect(all).toHaveLength(3);

    expect(
      all.every((delivery) => delivery.isUndone),
    ).toBe(true);
  });

  // TEST 5

  test("restores a dismissed batsman and reverses replacement selection after wicket undo", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    await page.getByRole("button", {
      name: "Wicket",
      exact: true,
    }).click();

    await page.getByLabel("Dismissal Type")
      .selectOption("BOWLED");

    page.once("dialog", (dialog) => dialog.accept());

    const wicket = await recordScoringDelivery(
      page,
      inningsId,
      "Confirm Wicket",
    );

    expect(wicket.innings.wickets).toBe(1);
    expect(wicket.innings.legalBalls).toBe(1);
    expect(wicket.innings.currentStriker).toBeNull();

    expect(wicket.innings.dismissedPlayers).toContain(
      fixture.openingPlayers.striker,
    );

    const card = page.locator(".next-player-card")
      .filter({
        has: page.getByRole("heading", {
          name: "Select Next Batsman",
          exact: true,
        }),
      });

    await expect(card).toBeVisible();

    const replacement = fixture.playersA[2];

    await card.getByLabel("Striker", {
      exact: true,
    }).selectOption(replacement._id);

    page.once("dialog", (dialog) => dialog.accept());

    const [selectionResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/innings/${inningsId}/batsman` &&
          response.request().method() === "POST",
      ),

      card.getByRole("button", {
        name: "Confirm Next Batsman",
        exact: true,
      }).click(),
    ]);

    expect(selectionResponse.status()).toBe(200);

    await expect(currentPlayer(page, "Striker"))
      .toHaveText(replacement.name);

    // Undo the wicket after replacement selection.

    const undone = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(undone.innings.wickets).toBe(0);
    expect(undone.innings.legalBalls).toBe(0);

    expect(undone.innings.dismissedPlayers).not.toContain(
      fixture.openingPlayers.striker,
    );

    expect(undone.innings.currentStriker).toBe(
      fixture.openingPlayers.striker,
    );

    expect(undone.innings.currentStriker).not.toBe(
      replacement._id,
    );

    expect(undone.innings.currentNonStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    expect(undone.innings.currentBowler).toBe(
      fixture.openingPlayers.bowler,
    );

    await expect(currentPlayer(page, "Striker"))
      .toHaveText(fixture.playersA[0].name);

    await expectHistoryCount(page, 0);

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toBeVisible();

    await expect(card).toHaveCount(0);

    const persisted = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(persisted.wickets).toBe(0);
    expect(persisted.dismissedPlayers).toHaveLength(0);
  });

  // TEST 6

  test("restores previous bowler and strike when the sixth delivery is undone", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    // Prepare the first five deliveries.

    await recordApiDotBalls(
      request,
      inningsId,
      5,
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    // Complete the over via UI.

    const sixthBall = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(sixthBall.overCompleted).toBe(true);

    expect(sixthBall.innings.currentBowler).toBeNull();

    const card = page.locator(".next-player-card")
      .filter({
        has: page.getByRole("heading", {
          name: "Select Next Bowler",
          exact: true,
        }),
      });

    await expect(card).toBeVisible();

    const newBowler = fixture.playersB[1];

    await card.getByLabel("Bowler", {
      exact: true,
    }).selectOption(newBowler._id);

    page.once("dialog", (dialog) => dialog.accept());

    const [selectionResponse] = await Promise.all([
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

    expect(selectionResponse.status()).toBe(200);

    await expect(currentPlayer(page, "Bowler"))
      .toHaveText(newBowler.name);

    // Undo the final ball of the previous over.

    const undone = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(undone.innings.legalBalls).toBe(5);
    expect(undone.overs).toBe("0.5");

    expect(undone.innings.currentBowler).toBe(
      fixture.openingPlayers.bowler,
    );

    expect(undone.innings.currentStriker).toBe(
      fixture.openingPlayers.striker,
    );

    expect(undone.innings.currentNonStriker).toBe(
      fixture.openingPlayers.nonStriker,
    );

    await expect(currentPlayer(page, "Bowler"))
      .toHaveText(fixture.playersB[0].name);

    await expectHistoryCount(page, 5);

    await expect(
      page.locator(".delivery-over summary"),
    ).toContainText("Over 1 (Incomplete)");

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      }),
    ).toBeVisible();

    // Record the sixth legal delivery again.

    const replacementBall = await recordScoringDelivery(
      page,
      inningsId,
      "Record dot ball",
    );

    expect(replacementBall.overs).toBe("1.0");
    expect(replacementBall.overCompleted).toBe(true);

    expect(replacementBall.ballEvent.sequence)
      .toBeGreaterThan(sixthBall.ballEvent.sequence);

    expect(replacementBall.ballEvent.legalBallsBefore)
      .toBe(5);

    await expectHistoryCount(page, 6);

    await expect(card).toBeVisible();
  });

  // TEST 7

  test("preserves undo idempotency and monotonic delivery sequences", async ({
    page,
    request,
  }) => {
    const fixture = await prepareInnings(request);

    const inningsId = fixture.innings._id;

    await page.goto(
      `/scorer/matches/${fixture.match._id}`,
    );

    const first = await recordScoringDelivery(
      page,
      inningsId,
      "Record 1 non-boundary runs",
    );

    const second = await recordScoringDelivery(
      page,
      inningsId,
      "Four (4)",
    );

    // An older active delivery must not be undoable.

    const invalidUndo = await request.post(
      `/api/innings/${inningsId}/undo`,
      {
        data: {
          clientEventId: first.ballEvent.clientEventId,
        },
      },
    );

    expect(invalidUndo.status()).toBe(409);

    const invalidBody = await invalidUndo.json();

    expect(invalidBody.success).toBe(false);

    expect(invalidBody.message).toBe(
      "Only the latest active delivery can be undone",
    );

    const unchanged = await readScoringResource(
      request,
      `/api/innings/${inningsId}`,
    );

    expect(unchanged.totalRuns).toBe(5);
    expect(unchanged.legalBalls).toBe(2);

    // Undo the latest delivery.

    const undone = await undoLatestDelivery(
      page,
      inningsId,
    );

    expect(undone.innings.totalRuns).toBe(1);
    expect(undone.innings.legalBalls).toBe(1);

    expect(undone.innings.nextDeliverySequence).toBe(
      second.innings.nextDeliverySequence,
    );

    // Repeat exactly the same undo request.

    const repeatedUndo = await request.post(
      `/api/innings/${inningsId}/undo`,
      {
        data: {
          clientEventId: second.ballEvent.clientEventId,
        },
      },
    );

    expect(repeatedUndo.status()).toBe(200);

    const repeatedBody = await repeatedUndo.json();

    expect(repeatedBody.success).toBe(true);

    expect(repeatedBody.message).toBe(
      "Delivery already undone",
    );

    expect(repeatedBody.data.innings.totalRuns).toBe(1);
    expect(repeatedBody.data.innings.legalBalls).toBe(1);

    expect(
      repeatedBody.data.innings.nextDeliverySequence,
    ).toBe(undone.innings.nextDeliverySequence);

    // Record a replacement delivery.

    const replacement = await recordScoringDelivery(
      page,
      inningsId,
      "Record 2 non-boundary runs",
    );

    expect(replacement.innings.totalRuns).toBe(3);
    expect(replacement.innings.legalBalls).toBe(2);

    expect(replacement.ballEvent.sequence)
      .toBe(second.ballEvent.sequence + 1);

    expect(replacement.ballEvent.legalBallsBefore)
      .toBe(1);

    expect(replacement.ballEvent.clientEventId)
      .not.toBe(second.ballEvent.clientEventId);

    // Active history excludes the undone delivery.

    const active = await readHistory(
      request,
      inningsId,
    );

    expect(active.map((delivery) => delivery._id))
      .toEqual([
        first.ballEvent._id,
        replacement.ballEvent._id,
      ]);

    // Complete history retains the undone event.

    const all = await readHistory(
      request,
      inningsId,
      true,
    );

    expect(all).toHaveLength(3);

    expect(all.map((delivery) => delivery.sequence))
      .toEqual([
        first.ballEvent.sequence,
        second.ballEvent.sequence,
        replacement.ballEvent.sequence,
      ]);

    expect(all.map((delivery) => delivery.isUndone))
      .toEqual([
        false,
        true,
        false,
      ]);

    await expectHistoryCount(page, 2);
    await expectScore(page, "3/0", "0.2", 2);
  });
});