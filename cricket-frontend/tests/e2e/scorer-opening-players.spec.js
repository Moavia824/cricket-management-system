import { test, expect } from "@playwright/test";

import {
  createScoringFixture,
  startScoringFixture,
  setupScoringFixture,
} from "./helpers/scoringData.js";

import {
  createTestPlayer,
} from "./helpers/testData.js";

async function createLiveFixture(
  request,
  options = {},
  tossDecision = "BAT"
) {
  const fixture =
    await createScoringFixture(
      request,
      options
    );

  return startScoringFixture(
    request,
    fixture,
    {
      tossDecision,
    }
  );
}

async function getInnings(
  request,
  inningsId
) {
  const response = await request.get(
    `/api/innings/${inningsId}`
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function openOpeningForm(
  page,
  fixture
) {
  await page.goto(
    `/scorer/matches/${fixture.match._id}`
  );

  await expect(
    page.getByRole("heading", {
      name: "Opening Players",
      exact: true,
    })
  ).toBeVisible();

  return page.locator(
    ".opening-players-form"
  );
}

async function selectOpeningPlayers(
  form,
  striker,
  nonStriker,
  bowler
) {
  await form
    .getByLabel("Striker", {
      exact: true,
    })
    .selectOption(striker._id);

  await form
    .getByLabel("Non-Striker", {
      exact: true,
    })
    .selectOption(nonStriker._id);

  await form
    .getByLabel("Opening Bowler", {
      exact: true,
    })
    .selectOption(bowler._id);
}

async function confirmOpeningPlayers(
  page,
  form,
  inningsId
) {
  page.once("dialog", (dialog) =>
    dialog.accept()
  );

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/setup` &&
        response.request().method() === "POST"
    ),

    form
      .getByRole("button", {
        name: "Confirm Opening Players",
        exact: true,
      })
      .click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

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

async function expectUnconfiguredInnings(
  request,
  inningsId
) {
  const innings = await getInnings(
    request,
    inningsId
  );

  expect(innings.currentStriker).toBeNull();

  expect(
    innings.currentNonStriker
  ).toBeNull();

  expect(innings.currentBowler).toBeNull();

  expect(innings.totalRuns).toBe(0);
  expect(innings.wickets).toBe(0);
  expect(innings.legalBalls).toBe(0);
}

test.describe("Scorer Opening Players", () => {
  test.setTimeout(60000);

  test("displays eligible players and prevents duplicate batsman selection", async ({
    page,
    request,
  }) => {
    const fixture =
      await createLiveFixture(request);

    // Registered squad member outside
    // the locked Playing XI.
    const reserve = await createTestPlayer(
      request,
      fixture.teamA._id,
      {
        name: "E2E Reserve Batsman",
        role: "BATSMAN",
      }
    );

    const form = await openOpeningForm(
      page,
      fixture
    );

    const striker = form.getByLabel(
      "Striker",
      { exact: true }
    );

    const nonStriker = form.getByLabel(
      "Non-Striker",
      { exact: true }
    );

    const bowler = form.getByLabel(
      "Opening Bowler",
      { exact: true }
    );

    const confirmButton = form.getByRole(
      "button",
      {
        name: "Confirm Opening Players",
        exact: true,
      }
    );

    await expect(
      confirmButton
    ).toBeDisabled();

    // Eleven eligible players plus placeholder.
    await expect(
      striker.locator("option")
    ).toHaveCount(12);

    await expect(
      nonStriker.locator("option")
    ).toHaveCount(12);

    await expect(
      bowler.locator("option")
    ).toHaveCount(12);

    // Reserve player must not be available.
    await expect(
      striker.getByRole("option", {
        name: reserve.name,
        exact: true,
      })
    ).toHaveCount(0);

    // Bowling team players must not appear
    // in batting selections.
    await expect(
      striker.getByRole("option", {
        name: fixture.playersB[0].name,
        exact: true,
      })
    ).toHaveCount(0);

    // Batting team players cannot bowl.
    await expect(
      bowler.getByRole("option", {
        name: fixture.playersA[0].name,
        exact: true,
      })
    ).toHaveCount(0);

    await striker.selectOption(
      fixture.playersA[0]._id
    );

    // Selected striker must be disabled
    // in the non-striker dropdown.
    await expect(
      nonStriker.getByRole("option", {
        name: fixture.playersA[0].name,
        exact: true,
      })
    ).toBeDisabled();

    await nonStriker.selectOption(
      fixture.playersA[1]._id
    );

    // Non-striker must be disabled
    // in the striker dropdown.
    await expect(
      striker.getByRole("option", {
        name: fixture.playersA[1].name,
        exact: true,
      })
    ).toBeDisabled();

    await expect(
      confirmButton
    ).toBeDisabled();

    await bowler.selectOption(
      fixture.playersB[0]._id
    );

    await expect(
      confirmButton
    ).toBeEnabled();

    await expectUnconfiguredInnings(
      request,
      fixture.innings._id
    );
  });

  test("cancels opening-player confirmation without persisting selections", async ({
    page,
    request,
  }) => {
    const fixture =
      await createLiveFixture(request);

    const form = await openOpeningForm(
      page,
      fixture
    );

    await selectOpeningPlayers(
      form,
      fixture.playersA[0],
      fixture.playersA[1],
      fixture.playersB[0]
    );

    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await form
      .getByRole("button", {
        name: "Confirm Opening Players",
        exact: true,
      })
      .click();

    await expect(
      form.getByLabel("Striker", {
        exact: true,
      })
    ).toHaveValue(
      fixture.playersA[0]._id
    );

    await expect(
      form.getByLabel("Non-Striker", {
        exact: true,
      })
    ).toHaveValue(
      fixture.playersA[1]._id
    );

    await expect(
      form.getByLabel("Opening Bowler", {
        exact: true,
      })
    ).toHaveValue(
      fixture.playersB[0]._id
    );

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      })
    ).toHaveCount(0);

    await expectUnconfiguredInnings(
      request,
      fixture.innings._id
    );
  });

  test("configures opening players and enables delivery controls", async ({
    page,
    request,
  }) => {
    const fixture =
      await createLiveFixture(request);

    const striker = fixture.playersA[0];
    const nonStriker = fixture.playersA[1];
    const bowler = fixture.playersB[0];

    const form = await openOpeningForm(
      page,
      fixture
    );

    await selectOpeningPlayers(
      form,
      striker,
      nonStriker,
      bowler
    );

    const configured =
      await confirmOpeningPlayers(
        page,
        form,
        fixture.innings._id
      );

    expect(configured.currentStriker).toBe(
      striker._id
    );

    expect(configured.currentNonStriker).toBe(
      nonStriker._id
    );

    expect(configured.currentBowler).toBe(
      bowler._id
    );

    await expect(
      page.getByText(
        "Innings setup completed successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Current Players",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(striker.name);

    await expect(
      currentPlayer(page, "Non-Striker")
    ).toHaveText(nonStriker.name);

    await expect(
      currentPlayer(page, "Bowler")
    ).toHaveText(bowler.name);

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Record dot ball",
        exact: true,
      })
    ).toBeEnabled();

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toHaveCount(0);

    const saved = await getInnings(
      request,
      fixture.innings._id
    );

    expect(saved.currentStriker).toBe(
      striker._id
    );

    expect(saved.currentNonStriker).toBe(
      nonStriker._id
    );

    expect(saved.currentBowler).toBe(
      bowler._id
    );

    expect(saved.totalRuns).toBe(0);
    expect(saved.wickets).toBe(0);
    expect(saved.legalBalls).toBe(0);

    expect(saved.nextDeliverySequence).toBe(
      1
    );

    // Verify persistence after reload.
    await page.reload();

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(striker.name);

    await expect(
      currentPlayer(page, "Non-Striker")
    ).toHaveText(nonStriker.name);

    await expect(
      currentPlayer(page, "Bowler")
    ).toHaveText(bowler.name);

    await expect(
      page.getByRole("button", {
        name: "Record dot ball",
        exact: true,
      })
    ).toBeEnabled();
  });

  test("selects opening players from the correct teams when Team B bats first", async ({
    page,
    request,
  }) => {
    const fixture =
      await createLiveFixture(
        request,
        {},
        "BOWL"
      );

    const form = await openOpeningForm(
      page,
      fixture
    );

    const striker = form.getByLabel(
      "Striker",
      { exact: true }
    );

    const bowler = form.getByLabel(
      "Opening Bowler",
      { exact: true }
    );

    // Team B is now the batting side.
    await expect(
      striker.getByRole("option", {
        name: fixture.playersB[0].name,
        exact: true,
      })
    ).toHaveCount(1);

    await expect(
      striker.getByRole("option", {
        name: fixture.playersA[0].name,
        exact: true,
      })
    ).toHaveCount(0);

    // Team A is now the bowling side.
    await expect(
      bowler.getByRole("option", {
        name: fixture.playersA[0].name,
        exact: true,
      })
    ).toHaveCount(1);

    await expect(
      bowler.getByRole("option", {
        name: fixture.playersB[0].name,
        exact: true,
      })
    ).toHaveCount(0);

    await selectOpeningPlayers(
      form,
      fixture.playersB[0],
      fixture.playersB[1],
      fixture.playersA[0]
    );

    await confirmOpeningPlayers(
      page,
      form,
      fixture.innings._id
    );

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(
      fixture.playersB[0].name
    );

    await expect(
      currentPlayer(page, "Non-Striker")
    ).toHaveText(
      fixture.playersB[1].name
    );

    await expect(
      currentPlayer(page, "Bowler")
    ).toHaveText(
      fixture.playersA[0].name
    );

    const saved = await getInnings(
      request,
      fixture.innings._id
    );

    expect(saved.battingTeam._id).toBe(
      fixture.teamB._id
    );

    expect(saved.bowlingTeam._id).toBe(
      fixture.teamA._id
    );

    expect(saved.currentStriker).toBe(
      fixture.playersB[0]._id
    );

    expect(saved.currentNonStriker).toBe(
      fixture.playersB[1]._id
    );

    expect(saved.currentBowler).toBe(
      fixture.playersA[0]._id
    );
  });

  test("rejects invalid, duplicate and ineligible opening-player selections", async ({
    request,
  }) => {
    const fixture =
      await createLiveFixture(request);

    const reserve = await createTestPlayer(
      request,
      fixture.teamA._id,
      {
        name: "E2E Ineligible Reserve",
        role: "BATSMAN",
      }
    );

    const endpoint =
      `/api/innings/${fixture.innings._id}/setup`;

    const validPayload = {
      striker: fixture.playersA[0]._id,

      nonStriker: fixture.playersA[1]._id,

      bowler: fixture.playersB[0]._id,
    };

    const cases = [
      {
        data: {},

        message:
          "Striker, non-striker and bowler are required",
      },

      {
        data: {
          ...validPayload,
          striker: "invalid-player-id",
        },

        message: "Invalid player ID",
      },

      {
        data: {
          ...validPayload,

          nonStriker:
            validPayload.striker,
        },

        message:
          "Selected players must be different",
      },

      {
        data: {
          ...validPayload,

          striker:
            fixture.playersB[1]._id,
        },

        message:
          "Striker and non-striker must belong to the batting Playing XI",
      },

      {
        data: {
          ...validPayload,

          bowler:
            fixture.playersA[2]._id,
        },

        message:
          "Bowler must belong to the bowling Playing XI",
      },

      {
        data: {
          ...validPayload,

          striker: reserve._id,
        },

        message:
          "Striker and non-striker must belong to the batting Playing XI",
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

    // Invalid requests must not partially
    // configure any opening players.
    await expectUnconfiguredInnings(
      request,
      fixture.innings._id
    );
  });

  test("prevents opening-player setup without configured Playing XI", async ({
    page,
    request,
  }) => {
    const fixture =
      await createLiveFixture(request, {
        withLineup: false,
      });

    const striker = await createTestPlayer(
      request,
      fixture.teamA._id,
      {
        name: "E2E Unconfigured Striker",
        role: "BATSMAN",
      }
    );

    const nonStriker = await createTestPlayer(
      request,
      fixture.teamA._id,
      {
        name: "E2E Unconfigured Non-Striker",
        role: "BATSMAN",
      }
    );

    const bowler = await createTestPlayer(
      request,
      fixture.teamB._id,
      {
        name: "E2E Unconfigured Bowler",
        role: "BOWLER",
      }
    );

    await page.goto(
      `/scorer/matches/${fixture.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "Playing XI Required",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toHaveCount(0);

    await expect(
      page.getByRole("heading", {
        name: "Record Delivery",
        exact: true,
      })
    ).toHaveCount(0);

    // Direct API must reject setup as well.
    const response = await request.post(
      `/api/innings/${fixture.innings._id}/setup`,
      {
        data: {
          striker: striker._id,
          nonStriker: nonStriker._id,
          bowler: bowler._id,
        },
      }
    );

    expect(response.status()).toBe(409);

    expect(
      (await response.json()).message
    ).toBe(
      "Playing XI must be configured first"
    );

    await expectUnconfiguredInnings(
      request,
      fixture.innings._id
    );
  });

  test("prevents overwriting previously configured opening players", async ({
    page,
    request,
  }) => {
    const live =
      await createLiveFixture(request);

    const fixture =
      await setupScoringFixture(
        request,
        live
      );

    // Attempt to replace all opening players.
    const response = await request.post(
      `/api/innings/${fixture.innings._id}/setup`,
      {
        data: {
          striker:
            fixture.playersA[2]._id,

          nonStriker:
            fixture.playersA[3]._id,

          bowler:
            fixture.playersB[1]._id,
        },
      }
    );

    expect(response.status()).toBe(409);

    expect(
      (await response.json()).message
    ).toBe(
      "Opening players have already been configured"
    );

    const saved = await getInnings(
      request,
      fixture.innings._id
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

    await page.goto(
      `/scorer/matches/${fixture.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "Current Players",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toHaveCount(0);

    await expect(
      currentPlayer(page, "Striker")
    ).toHaveText(
      fixture.playersA[0].name
    );

    await expect(
      page.getByRole("button", {
        name: "Record dot ball",
        exact: true,
      })
    ).toBeEnabled();
  });
});