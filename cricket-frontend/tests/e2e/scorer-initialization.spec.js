import { test, expect } from "@playwright/test";

import {
  createScoringFixture,
  startScoringFixture,
} from "./helpers/scoringData.js";

import {
  createTestTeam,
} from "./helpers/testData.js";

async function getResource(
  request,
  endpoint
) {
  const response = await request.get(
    endpoint
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function getMatch(
  request,
  matchId
) {
  return getResource(
    request,
    `/api/matches/${matchId}`
  );
}

async function getInnings(
  request,
  matchId
) {
  return getResource(
    request,
    `/api/innings/match/${matchId}`
  );
}

async function openTossForm(
  page,
  fixture
) {
  await page.goto(
    `/scorer/matches/${fixture.match._id}`
  );

  await expect(
    page.getByRole("heading", {
      name: "Match Initialization",
      exact: true,
    })
  ).toBeVisible();

  return page.locator(".scorer-toss-form");
}

async function selectToss(
  form,
  team,
  decision
) {
  await form
    .getByRole("radio", {
      name: team.name,
      exact: true,
    })
    .check();

  await form
    .getByRole("radio", {
      name:
        decision === "BAT"
          ? "Bat First"
          : "Bowl First",

      exact: true,
    })
    .check();
}

async function confirmStart(
  page,
  form,
  matchId
) {
  page.once("dialog", (dialog) =>
    dialog.accept()
  );

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/matches/${matchId}/start` &&
        response.request().method() === "POST"
    ),

    form
      .getByRole("button", {
        name: "Start Match",
        exact: true,
      })
      .click(),
  ]);

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function expectInitialInnings(
  request,
  fixture,
  battingTeam,
  bowlingTeam
) {
  const innings = await getInnings(
    request,
    fixture.match._id
  );

  expect(innings).toHaveLength(1);

  const first = innings[0];

  expect(first.inningsNumber).toBe(1);

  expect(first.status).toBe(
    "IN_PROGRESS"
  );

  expect(first.battingTeam._id).toBe(
    battingTeam._id
  );

  expect(first.bowlingTeam._id).toBe(
    bowlingTeam._id
  );

  expect(first.oversLimit).toBe(
    fixture.tournament.overs
  );

  expect(first.totalRuns).toBe(0);
  expect(first.wickets).toBe(0);
  expect(first.legalBalls).toBe(0);
  expect(first.extras).toBe(0);
  expect(first.overs).toBe("0.0");

  expect(first.remainingBalls).toBe(
    fixture.tournament.overs * 6
  );

  expect(first.currentStriker).toBeNull();

  expect(
    first.currentNonStriker
  ).toBeNull();

  expect(first.currentBowler).toBeNull();

  expect(first.target).toBeNull();

  expect(first.nextDeliverySequence).toBe(
    1
  );

  return first;
}

test.describe("Scorer Match Initialization", () => {
  test.setTimeout(60000);

  test("validates toss selection and displays correct first innings preview", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const form = await openTossForm(
      page,
      fixture
    );

    const startButton = form.getByRole(
      "button",
      {
        name: "Start Match",
        exact: true,
      }
    );

    const batFirst = form.getByRole(
      "radio",
      {
        name: "Bat First",
        exact: true,
      }
    );

    const bowlFirst = form.getByRole(
      "radio",
      {
        name: "Bowl First",
        exact: true,
      }
    );

    // Initially no toss winner is selected.
    await expect(
      startButton
    ).toBeDisabled();

    await expect(batFirst).toBeDisabled();

    await expect(
      bowlFirst
    ).toBeDisabled();

    await expect(
      page.getByText("Format: Custom", {
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByText(
        "Overs per innings: 2",
        { exact: true }
      )
    ).toBeVisible();

    // Select toss winner.
    await form
      .getByRole("radio", {
        name: fixture.teamA.name,
        exact: true,
      })
      .check();

    await expect(batFirst).toBeEnabled();
    await expect(bowlFirst).toBeEnabled();

    await expect(
      startButton
    ).toBeDisabled();

    // Toss winner chooses batting.
    await batFirst.check();

    await expect(
      startButton
    ).toBeEnabled();

    const preview = page.locator(
      ".scorer-innings-preview"
    );

    await expect(
      preview.getByRole("heading", {
        name: "First Innings Preview",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      preview.getByText(
        `Batting Team: ${fixture.teamA.name}`,
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      preview.getByText(
        `Bowling Team: ${fixture.teamB.name}`,
        { exact: true }
      )
    ).toBeVisible();

    // Toss winner changes decision to bowling.
    await bowlFirst.check();

    await expect(
      preview.getByText(
        `Batting Team: ${fixture.teamB.name}`,
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      preview.getByText(
        `Bowling Team: ${fixture.teamA.name}`,
        { exact: true }
      )
    ).toBeVisible();

    // Preview must not mutate match data.
    const match = await getMatch(
      request,
      fixture.match._id
    );

    expect(match.status).toBe("SCHEDULED");

    expect(match.tossWinner).toBeNull();

    expect(
      await getInnings(
        request,
        fixture.match._id
      )
    ).toHaveLength(0);
  });

  test("cancels match initialization without creating an innings", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const form = await openTossForm(
      page,
      fixture
    );

    await selectToss(
      form,
      fixture.teamA,
      "BAT"
    );

    page.once("dialog", (dialog) =>
      dialog.dismiss()
    );

    await form
      .getByRole("button", {
        name: "Start Match",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: "Match Initialization",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      form.getByRole("radio", {
        name: fixture.teamA.name,
        exact: true,
      })
    ).toBeChecked();

    await expect(
      form.getByRole("radio", {
        name: "Bat First",
        exact: true,
      })
    ).toBeChecked();

    const saved = await getMatch(
      request,
      fixture.match._id
    );

    expect(saved.status).toBe("SCHEDULED");
    expect(saved.tossWinner).toBeNull();
    expect(saved.tossDecision).toBeNull();
    expect(saved.startedAt).toBeNull();

    expect(
      await getInnings(
        request,
        fixture.match._id
      )
    ).toHaveLength(0);

    const tournament = await getResource(
      request,
      `/api/tournaments/${fixture.tournament._id}`
    );

    expect(tournament.status).toBe(
      "UPCOMING"
    );
  });

  test("starts a match when the toss winner elects to bat", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request);

    const form = await openTossForm(
      page,
      fixture
    );

    await selectToss(
      form,
      fixture.teamA,
      "BAT"
    );

    const started = await confirmStart(
      page,
      form,
      fixture.match._id
    );

    expect(started.match.status).toBe(
      "LIVE"
    );

    expect(started.match.tossWinner).toBe(
      fixture.teamA._id
    );

    expect(started.match.tossDecision).toBe(
      "BAT"
    );

    expect(started.innings._id).toBeTruthy();

    await expect(
      page.getByText(
        "Match started successfully",
        { exact: true }
      )
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toBeVisible();

    const scoreboard = page.locator(
      ".scorer-scoreboard"
    );

    await expect(
      scoreboard.getByRole("heading", {
        name: fixture.teamA.name,
        exact: true,
      })
    ).toBeVisible();

    await expect(
      scoreboard.locator(
        ".scorer-scoreboard-score"
      )
    ).toHaveText("0/0");

    await expect(
      scoreboard.getByText(
        "0.0 / 2 overs",
        { exact: true }
      )
    ).toBeVisible();

    const first = await expectInitialInnings(
      request,
      fixture,
      fixture.teamA,
      fixture.teamB
    );

    expect(first._id).toBe(
      started.innings._id
    );

    const tournament = await getResource(
      request,
      `/api/tournaments/${fixture.tournament._id}`
    );

    expect(tournament.status).toBe("LIVE");

    const saved = await getMatch(
      request,
      fixture.match._id
    );

    expect(saved.status).toBe("LIVE");

    expect(saved.tossWinner).toBe(
      fixture.teamA._id
    );

    expect(saved.tossDecision).toBe("BAT");
    expect(saved.startedAt).toBeTruthy();

    // Verify the match resumes after reload.
    await page.reload();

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

  test("correctly reverses batting and bowling teams when the toss winner elects to bowl", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
        overs: 5,
      });

    const form = await openTossForm(
      page,
      fixture
    );

    await selectToss(
      form,
      fixture.teamA,
      "BOWL"
    );

    const started = await confirmStart(
      page,
      form,
      fixture.match._id
    );

    expect(started.match.tossDecision).toBe(
      "BOWL"
    );

    expect(started.match.tossWinner).toBe(
      fixture.teamA._id
    );

    await expectInitialInnings(
      request,
      fixture,
      fixture.teamB,
      fixture.teamA
    );

    const scoreboard = page.locator(
      ".scorer-scoreboard"
    );

    await expect(
      scoreboard.getByRole("heading", {
        name: fixture.teamB.name,
        exact: true,
      })
    ).toBeVisible();

    await expect(
      scoreboard.getByText(
        "0.0 / 5 overs",
        { exact: true }
      )
    ).toBeVisible();

    // Toss may be recorded before the
    // Playing XI has been configured.
    await expect(
      page.getByRole("heading", {
        name: "Playing XI Required",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: "Configure Playing XI",
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/admin/matches/${fixture.match._id}/lineup`
    );

    await expect(
      page.getByRole("heading", {
        name: "Opening Players",
        exact: true,
      })
    ).toHaveCount(0);
  });

  test("rejects missing, invalid and non-participating toss selections", async ({
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const thirdTeam = await createTestTeam(
      request,
      fixture.tournament._id,
      {
        name: "E2E Nonparticipating Team",
        shortName: "ENT",
      }
    );

    const endpoint =
      `/api/matches/${fixture.match._id}/start`;

    const cases = [
      {
        data: {},

        message:
          "Toss winner and toss decision are required",
      },

      {
        data: {
          tossWinner: "invalid-team-id",
          tossDecision: "BAT",
        },

        message:
          "Invalid toss winner ID",
      },

      {
        data: {
          tossWinner: fixture.teamA._id,
          tossDecision: "FIELD",
        },

        message:
          "Toss decision must be BAT or BOWL",
      },

      {
        data: {
          tossWinner: thirdTeam._id,
          tossDecision: "BAT",
        },

        message:
          "Toss winner must be a participating team",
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

    const saved = await getMatch(
      request,
      fixture.match._id
    );

    expect(saved.status).toBe("SCHEDULED");
    expect(saved.tossWinner).toBeNull();
    expect(saved.tossDecision).toBeNull();

    expect(
      await getInnings(
        request,
        fixture.match._id
      )
    ).toHaveLength(0);

    const tournament = await getResource(
      request,
      `/api/tournaments/${fixture.tournament._id}`
    );

    expect(tournament.status).toBe(
      "UPCOMING"
    );
  });

  test("prevents duplicate match initialization and preserves the original innings", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const started = await startScoringFixture(
      request,
      fixture
    );

    // Attempt to restart with a different
    // toss winner and toss decision.
    const duplicateResponse =
      await request.post(
        `/api/matches/${fixture.match._id}/start`,
        {
          data: {
            tossWinner: fixture.teamB._id,
            tossDecision: "BOWL",
          },
        }
      );

    expect(
      duplicateResponse.status()
    ).toBe(409);

    expect(
      (await duplicateResponse.json()).message
    ).toBe(
      "Only scheduled matches can be started"
    );

    const innings = await getInnings(
      request,
      fixture.match._id
    );

    expect(innings).toHaveLength(1);

    expect(innings[0]._id).toBe(
      started.innings._id
    );

    const saved = await getMatch(
      request,
      fixture.match._id
    );

    expect(saved.tossWinner).toBe(
      fixture.teamA._id
    );

    expect(saved.tossDecision).toBe("BAT");
    expect(saved.status).toBe("LIVE");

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
      page.getByRole("button", {
        name: "Start Match",
        exact: true,
      })
    ).toHaveCount(0);
  });

  test("prevents initializing an abandoned match", async ({
    page,
    request,
  }) => {
    const fixture =
      await createScoringFixture(request, {
        withLineup: false,
      });

    const abandonResponse =
      await request.post(
        `/api/matches/${fixture.match._id}/abandon`,
        {
          data: {
            reason: "E2E abandoned initialization test",
          },
        }
      );

    expect(
      abandonResponse.status()
    ).toBe(200);

    await page.goto(
      `/scorer/matches/${fixture.match._id}`
    );

    await expect(
      page.getByRole("heading", {
        name: "Scoring Unavailable",
        exact: true,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Start Match",
        exact: true,
      })
    ).toHaveCount(0);

    const response = await request.post(
      `/api/matches/${fixture.match._id}/start`,
      {
        data: {
          tossWinner: fixture.teamA._id,
          tossDecision: "BAT",
        },
      }
    );

    expect(response.status()).toBe(409);

    const saved = await getMatch(
      request,
      fixture.match._id
    );

    expect(saved.status).toBe(
      "ABANDONED"
    );

    expect(
      await getInnings(
        request,
        fixture.match._id
      )
    ).toHaveLength(0);

    await expect(
      page.getByRole("link", {
        name: "View Public Scorecard",
        exact: true,
      })
    ).toHaveAttribute(
      "href",
      `/matches/${fixture.match._id}`
    );
  });
});