import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
  readScoringResource,
  recordScoringDelivery,
} from "./helpers/scoringData.js";

import {
  createTestPlayer,
} from "./helpers/testData.js";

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

async function openWicketForm(page) {
  await page
    .getByRole("group", {
      name: "Delivery type",
      exact: true,
    })
    .getByRole("button", {
      name: "Wicket",
      exact: true,
    })
    .click();

  const form = page.locator(
    ".wicket-form"
  );

  await expect(
    form.getByRole("heading", {
      name: "Record Wicket",
      exact: true,
    })
  ).toBeVisible();

  return form;
}

async function recordWicket(
  page,
  fixture,
  kind,
  fielder = null
) {
  const form = await openWicketForm(page);

  await form
    .getByLabel("Dismissal Type", {
      exact: true,
    })
    .selectOption(kind);

  if (fielder) {
    await form
      .getByLabel(
        kind === "STUMPED"
          ? "Stumping Fielder"
          : "Catching Fielder",
        {
          exact: true,
        }
      )
      .selectOption(fielder._id);
  }

  page.once("dialog", (dialog) =>
    dialog.accept()
  );

  return recordScoringDelivery(
    page,
    fixture.innings._id,
    "Confirm Wicket"
  );
}

async function selectNextBatsman(
  page,
  fixture,
  player,
  position = "Striker"
) {
  const form = page
    .locator(".next-player-card")
    .filter({
      has: page.getByRole("heading", {
        name: "Select Next Batsman",
        exact: true,
      }),
    });

  await expect(form).toBeVisible();

  await form
    .getByLabel(position, {
      exact: true,
    })
    .selectOption(player._id);

  page.once("dialog", (dialog) =>
    dialog.accept()
  );

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${fixture.innings._id}/batsman` &&
        response.request().method() === "POST"
    ),

    form
      .getByRole("button", {
        name: "Confirm Next Batsman",
        exact: true,
      })
      .click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  await expect(
    page.getByText(
      "Next batsman selected successfully",
      { exact: true }
    )
  ).toBeVisible();

  return body.data;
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

test.describe("Scorer Wickets and Next Batsman Selection", () => {
  test.setTimeout(60000);

  test("records a bowled wicket and resumes scoring after selecting the next batsman", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const dismissedPlayer =
      fixture.playersA[0];

    const existingNonStriker =
      fixture.playersA[1];

    const replacement =
      fixture.playersA[2];

    await openScoringPage(
      page,
      fixture
    );

    const form = await openWicketForm(page);

    const confirmButton = form.getByRole(
      "button",
      {
        name: "Confirm Wicket",
        exact: true,
      }
    );

    await expect(
      confirmButton
    ).toBeDisabled();

    await expect(
      form.locator(
        ".wicket-player-info strong"
      )
    ).toHaveText(dismissedPlayer.name);

    await form
      .getByLabel("Dismissal Type", {
        exact: true,
      })
      .selectOption("BOWLED");

    await expect(
      confirmButton
    ).toBeEnabled();

    // Cancel wicket confirmation.
    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await confirmButton.click();

    const unchanged = await getInnings(
      request,
      fixture
    );

    expect(unchanged.wickets).toBe(0);
    expect(unchanged.legalBalls).toBe(0);

    // Confirm wicket.
    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const result =
      await recordScoringDelivery(
        page,
        fixture.innings._id,
        "Confirm Wicket"
      );

    expect(result.innings.wickets).toBe(1);

    expect(result.innings.totalRuns).toBe(0);

    expect(result.innings.legalBalls).toBe(1);

    expect(
      result.ballEvent.wicket.kind
    ).toBe("BOWLED");

    expect(
      result.ballEvent.wicket.playerOut
    ).toBe(dismissedPlayer._id);

    expect(
      result.ballEvent.wicket.fielder
    ).toBeNull();

    expect(
      result.innings.currentStriker
    ).toBeNull();

    expect(
      result.innings.dismissedPlayers
    ).toContain(dismissedPlayer._id);

    await expect(
      page.getByRole("heading", {
        name: "Select Next Batsman",
        exact: true,
      })
    ).toBeVisible();

    // Scoring must be blocked until
    // the vacant position is filled.
    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      })
    ).toHaveCount(0);

    const nextBatsman = page
      .locator(".next-player-card")
      .getByLabel("Striker", {
        exact: true,
      });

    await expect(
      nextBatsman.getByRole("option", {
        name:
          `${dismissedPlayer.name} (Dismissed)`,

        exact: true,
      })
    ).toBeDisabled();

    await expect(
      nextBatsman.getByRole("option", {
        name:
          `${existingNonStriker.name} (Already batting)`,

        exact: true,
      })
    ).toBeDisabled();

    await expect(
      page.getByText(
        "9 eligible players",
        { exact: true }
      )
    ).toBeVisible();

    // Select replacement batsman.
    const selected = await selectNextBatsman(
      page,
      fixture,
      replacement
    );

    expect(selected.currentStriker).toBe(
      replacement._id
    );

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(replacement.name);

    await expect(
      currentPlayer(page, "Non-Striker")
    ).toHaveText(
      existingNonStriker.name
    );

    await expect(
      page.getByRole("button", {
        name: "Record dot ball",
        exact: true,
      })
    ).toBeEnabled();

    // Continue scoring with replacement
    // batsman after the wicket.
    await recordScoringDelivery(
      page,
      fixture.innings._id,
      "Four (4)"
    );

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(4);
    expect(saved.wickets).toBe(1);
    expect(saved.legalBalls).toBe(2);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const outBatter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        dismissedPlayer._id
    );

    expect(outBatter.isOut).toBe(true);

    expect(outBatter.dismissal.kind).toBe(
      "BOWLED"
    );

    const newBatter = scorecard.batting.find(
      (player) =>
        player.playerId === replacement._id
    );

    expect(newBatter.runs).toBe(4);

    expect(scorecard.fallOfWickets).toHaveLength(
      1
    );

    expect(
      scorecard.fallOfWickets[0]
    ).toMatchObject({
      wicketNumber: 1,
      score: 0,
      overs: "0.1",
      playerId: dismissedPlayer._id,
      wicketType: "BOWLED",
      deliverySequence: 1,
    });

    expect(
      scorecard.partnerships
    ).toHaveLength(2);

    expect(
      scorecard.partnerships[0].status
    ).toBe("BROKEN");

    expect(
      scorecard.partnerships[1].status
    ).toBe("UNBROKEN");

    expect(
      scorecard.partnerships[1].runs
    ).toBe(4);
  });

  test("records a caught dismissal only after selecting an eligible fielder", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const fielder = fixture.playersB[1];

    const reserveFielder =
      await createTestPlayer(
        request,
        fixture.teamB._id,
        {
          name: "E2E Reserve Fielder",
          role: "ALL_ROUNDER",
        }
      );

    await openScoringPage(
      page,
      fixture
    );

    const form = await openWicketForm(page);

    await form
      .getByLabel("Dismissal Type", {
        exact: true,
      })
      .selectOption("CAUGHT");

    const fielderSelect = form.getByLabel(
      "Catching Fielder",
      { exact: true }
    );

    const confirmButton = form.getByRole(
      "button",
      {
        name: "Confirm Wicket",
        exact: true,
      }
    );

    await expect(
      confirmButton
    ).toBeDisabled();

    // Eleven bowling XI players plus
    // the placeholder option.
    await expect(
      fielderSelect.locator("option")
    ).toHaveCount(12);

    await expect(
      fielderSelect.getByRole("option", {
        name: reserveFielder.name,
        exact: true,
      })
    ).toHaveCount(0);

    await expect(
      fielderSelect.getByRole("option", {
        name: fixture.playersA[0].name,
        exact: true,
      })
    ).toHaveCount(0);

    await fielderSelect.selectOption(
      fielder._id
    );

    await expect(
      confirmButton
    ).toBeEnabled();

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const result =
      await recordScoringDelivery(
        page,
        fixture.innings._id,
        "Confirm Wicket"
      );

    expect(
      result.ballEvent.wicket.kind
    ).toBe("CAUGHT");

    expect(
      result.ballEvent.wicket.fielder
    ).toBe(fielder._id);

    expect(
      result.ballEvent.wicket.playerOut
    ).toBe(
      fixture.openingPlayers.striker
    );

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const batter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.striker
    );

    expect(batter.isOut).toBe(true);

    expect(batter.dismissal).toEqual({
      kind: "CAUGHT",
      bowler: fixture.playersB[0].name,
      fielder: fielder.name,
    });

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.wickets).toBe(1);
    expect(bowler.legalBalls).toBe(1);
    expect(bowler.runs).toBe(0);

    await expect(
      page.getByRole("list", {
        name: "Last six recorded deliveries",
        exact: true,
      }).locator(".delivery-token")
    ).toHaveText(["W"]);
  });

  test("records a stumped dismissal with the required fielder information", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const fielder = fixture.playersB[2];

    await openScoringPage(
      page,
      fixture
    );

    const form = await openWicketForm(page);

    await form
      .getByLabel("Dismissal Type", {
        exact: true,
      })
      .selectOption("STUMPED");

    await expect(
      form.getByRole("button", {
        name: "Confirm Wicket",
        exact: true,
      })
    ).toBeDisabled();

    await form
      .getByLabel("Stumping Fielder", {
        exact: true,
      })
      .selectOption(fielder._id);

    page.once("dialog", (dialog) =>
      dialog.accept()
    );

    const result =
      await recordScoringDelivery(
        page,
        fixture.innings._id,
        "Confirm Wicket"
      );

    expect(
      result.ballEvent.wicket.kind
    ).toBe("STUMPED");

    expect(
      result.ballEvent.wicket.fielder
    ).toBe(fielder._id);

    expect(result.innings.wickets).toBe(1);

    expect(
      result.ballEvent.isLegalDelivery
    ).toBe(true);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    const batter = scorecard.batting.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.striker
    );

    expect(batter.dismissal.kind).toBe(
      "STUMPED"
    );

    expect(batter.dismissal.fielder).toBe(
      fielder.name
    );

    expect(
      scorecard.fallOfWickets[0].wicketType
    ).toBe("STUMPED");
  });

  test("records LBW and hit-wicket dismissals with correct bowler credit", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    await openScoringPage(
      page,
      fixture
    );

    // First wicket: LBW.
    const first = await recordWicket(
      page,
      fixture,
      "LBW"
    );

    expect(first.innings.wickets).toBe(1);

    expect(
      first.ballEvent.wicket.kind
    ).toBe("LBW");

    expect(
      first.ballEvent.wicket.fielder
    ).toBeNull();

    const replacement =
      fixture.playersA[2];

    await selectNextBatsman(
      page,
      fixture,
      replacement
    );

    // Second wicket: Hit wicket.
    const second = await recordWicket(
      page,
      fixture,
      "HIT_WICKET"
    );

    expect(second.innings.wickets).toBe(2);

    expect(
      second.ballEvent.wicket.kind
    ).toBe("HIT_WICKET");

    expect(
      second.ballEvent.wicket.playerOut
    ).toBe(replacement._id);

    expect(
      second.ballEvent.wicket.fielder
    ).toBeNull();

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.totalRuns).toBe(0);
    expect(saved.wickets).toBe(2);
    expect(saved.legalBalls).toBe(2);

    expect(saved.dismissedPlayers).toEqual([
      fixture.playersA[0]._id,
      replacement._id,
    ]);

    const scorecard = await getScorecard(
      request,
      fixture
    );

    expect(
      scorecard.fallOfWickets.map(
        (wicket) => wicket.wicketType
      )
    ).toEqual([
      "LBW",
      "HIT_WICKET",
    ]);

    const bowler = scorecard.bowling.find(
      (player) =>
        player.playerId ===
        fixture.openingPlayers.bowler
    );

    expect(bowler.wickets).toBe(2);
    expect(bowler.legalBalls).toBe(2);
    expect(bowler.runs).toBe(0);

    await expect(
      page.getByRole("heading", {
        name: "Select Next Batsman",
        exact: true,
      })
    ).toBeVisible();
  });

  test("rejects invalid dismissal types and unsupported wicket combinations", async ({
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const striker =
      fixture.openingPlayers.striker;

    const nonStriker =
      fixture.openingPlayers.nonStriker;

    const basePayload = {
      runsOffBat: 0,
      boundary: 0,
      extras: {},

      wicket: {
        kind: "BOWLED",
        playerOut: striker,
        fielder: null,
      },
    };

    const cases = [
      {
        data: {
          wicket: {
            kind: "RUN_OUT",
            playerOut: striker,
          },
        },

        message:
          "Unsupported wicket type",
      },

      {
        data: {
          wicket: {
            kind: "BOWLED",
            playerOut: nonStriker,
          },
        },

        message:
          "Only the current striker can be dismissed by this wicket type",
      },

      {
        data: {
          wicket: {
            kind: "CAUGHT",
            playerOut: striker,
          },
        },

        message:
          "Invalid fielder details for this wicket type",
      },

      {
        data: {
          wicket: {
            kind: "CAUGHT",
            playerOut: striker,
            fielder: fixture.playersA[2]._id,
          },
        },

        message:
          "Fielder must belong to the bowling Playing XI",
      },

      {
        data: {
          wicket: {
            kind: "BOWLED",
            playerOut: striker,
            fielder: fixture.playersB[1]._id,
          },
        },

        message:
          "Invalid fielder details for this wicket type",
      },

      {
        data: {
          extras: {
            noBalls: 1,
          },
        },

        message:
          "Current wicket types require a zero-run legal delivery",
      },

      {
        data: {
          extras: {
            wides: 1,
          },
        },

        message:
          "Current wicket types require a zero-run legal delivery",
      },

      {
        data: {
          runsOffBat: 1,
        },

        message:
          "Current wicket types require a zero-run legal delivery",
      },
    ];

    for (const invalidCase of cases) {
      const response = await request.post(
        `/api/innings/${fixture.innings._id}/deliveries`,
        {
          data: {
            ...basePayload,

            clientEventId: randomUUID(),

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

    expect(saved.wickets).toBe(0);
    expect(saved.legalBalls).toBe(0);
    expect(saved.totalRuns).toBe(0);

    expect(saved.dismissedPlayers).toHaveLength(
      0
    );

    expect(saved.nextDeliverySequence).toBe(
      1
    );

    expect(saved.currentStriker).toBe(
      striker
    );

    const deliveries = await getDeliveries(
      request,
      fixture
    );

    expect(deliveries).toHaveLength(0);
  });

  test("rejects dismissed, active, wrong-team and non-lineup replacement batsmen", async ({
    page,
    request,
  }) => {
    const fixture =
      await createReadyFixture(request);

    const reserve = await createTestPlayer(
      request,
      fixture.teamA._id,
      {
        name: "E2E Replacement Reserve",
        role: "BATSMAN",
      }
    );

    await openScoringPage(
      page,
      fixture
    );

    await recordWicket(
      page,
      fixture,
      "BOWLED"
    );

    const endpoint =
      `/api/innings/${fixture.innings._id}/batsman`;

    const cases = [
      {
        player: "invalid-player-id",

        message:
          "Valid batsman ID is required",
      },

      {
        player: fixture.playersA[0]._id,

        message:
          "Dismissed batsman cannot bat again",
      },

      {
        player: fixture.playersA[1]._id,

        message:
          "Player is already batting",
      },

      {
        player: fixture.playersB[0]._id,

        message:
          "Player must belong to the batting Playing XI",
      },

      {
        player: reserve._id,

        message:
          "Player must belong to the batting Playing XI",
      },
    ];

    for (const invalidCase of cases) {
      const response = await request.post(
        endpoint,
        {
          data: {
            player: invalidCase.player,
          },
        }
      );

      expect(response.status()).toBe(400);

      expect(
        (await response.json()).message
      ).toBe(
        invalidCase.message
      );
    }

    // Another delivery cannot be recorded
    // while the batting position is vacant.
    const deliveryResponse =
      await request.post(
        `/api/innings/${fixture.innings._id}/deliveries`,
        {
          data: {
            clientEventId: randomUUID(),
            runsOffBat: 1,
            boundary: 0,
            extras: {},
            wicket: null,
          },
        }
      );

    expect(
      deliveryResponse.status()
    ).toBe(409);

    expect(
      (await deliveryResponse.json()).message
    ).toBe(
      "Select active batsmen and bowler first"
    );

    const unchanged = await getInnings(
      request,
      fixture
    );

    expect(
      unchanged.currentStriker
    ).toBeNull();

    expect(unchanged.wickets).toBe(1);
    expect(unchanged.legalBalls).toBe(1);

    // A valid replacement is accepted.
    const replacement =
      fixture.playersA[2];

    await selectNextBatsman(
      page,
      fixture,
      replacement
    );

    // Another replacement cannot overwrite
    // an occupied batting position.
    const duplicateResponse =
      await request.post(
        endpoint,
        {
          data: {
            player: fixture.playersA[3]._id,
          },
        }
      );

    expect(
      duplicateResponse.status()
    ).toBe(409);

    expect(
      (await duplicateResponse.json()).message
    ).toBe(
      "Both batting positions are already occupied"
    );

    const saved = await getInnings(
      request,
      fixture
    );

    expect(saved.currentStriker).toBe(
      replacement._id
    );

    expect(saved.currentNonStriker).toBe(
      fixture.playersA[1]._id
    );

    expect(saved.nextDeliverySequence).toBe(
      2
    );

    await page.reload();

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(replacement.name);

    await expect(
      page.getByRole("button", {
        name: "Record dot ball",
        exact: true,
      })
    ).toBeEnabled();
  });
});