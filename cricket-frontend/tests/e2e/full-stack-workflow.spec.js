import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestPlayer,
} from "./helpers/testData.js";

import {
  readScoringResource,
  recordScoringDelivery,
} from "./helpers/scoringData.js";

// Keep date inputs independent of local timezone.

test.use({
  timezoneId: "UTC",
});

// --------------------------------------------------
// Common helpers
// --------------------------------------------------

function futureDate(days) {
  return new Date(
    Date.now() + days * 24 * 60 * 60 * 1000,
  ).toISOString().slice(0, 10);
}

async function submitMutation(
  page,
  endpoint,
  method,
  button,
  expectedStatus,
  confirm = false,
) {
  if (confirm) {
    page.once("dialog", (dialog) => dialog.accept());
  }

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === endpoint &&
        response.request().method() === method,
    ),

    button.click(),
  ]);

  expect(response.status()).toBe(expectedStatus);

  const body = await response.json();

  expect(body.success).toBe(true);

  return body.data;
}

async function openForm(page, url, buttonName) {
  await page.goto(url);

  await page.getByRole("button", {
    name: buttonName,
    exact: true,
  }).click();

  await expect(
    page.getByRole("heading", {
      name: buttonName,
      exact: true,
    }),
  ).toBeVisible();

  return page.locator("form");
}

// --------------------------------------------------
// Admin management helpers
// --------------------------------------------------

async function createTournamentThroughUI(page, name) {
  const form = await openForm(
    page,
    "/admin/tournaments",
    "Create Tournament",
  );

  await form.getByLabel("Tournament Name", {
    exact: true,
  }).fill(name);

  await form.getByLabel("Format", {
    exact: true,
  }).selectOption("Custom");

  await form.getByLabel("Overs per Innings")
    .fill("1");

  await form.getByLabel("Start Date", {
    exact: true,
  }).fill(futureDate(2));

  await form.getByLabel("End Date", {
    exact: true,
  }).fill(futureDate(5));

  const tournament = await submitMutation(
    page,
    "/api/tournaments",
    "POST",
    form.getByRole("button", {
      name: "Create Tournament",
      exact: true,
    }),
    201,
  );

  expect(tournament._id).toBeTruthy();
  expect(tournament.name).toBe(name);
  expect(tournament.overs).toBe(1);
  expect(tournament.status).toBe("UPCOMING");

  await expect(
    page.getByText("Tournament created successfully", {
      exact: true,
    }),
  ).toBeVisible();

  return tournament;
}

async function createTeamThroughUI(
  page,
  tournament,
  name,
  shortName,
) {
  const form = await openForm(
    page,
    "/admin/teams",
    "Create Team",
  );

  await form.getByLabel("Team Name", {
    exact: true,
  }).fill(name);

  await form.getByLabel("Short Name", {
    exact: true,
  }).fill(shortName);

  await form.getByLabel("Tournament", {
    exact: true,
  }).selectOption(tournament._id);

  const team = await submitMutation(
    page,
    "/api/teams",
    "POST",
    form.getByRole("button", {
      name: "Create Team",
      exact: true,
    }),
    201,
  );

  expect(team._id).toBeTruthy();
  expect(team.name).toBe(name);

  await expect(
    page.getByText("Team created successfully", {
      exact: true,
    }),
  ).toBeVisible();

  return team;
}

async function createPlayerThroughUI(
  page,
  tournament,
  team,
  name,
) {
  const form = await openForm(
    page,
    "/admin/players",
    "Create Player",
  );

  await form.getByLabel("Player Name", {
    exact: true,
  }).fill(name);

  await form.getByLabel("Player Role", {
    exact: true,
  }).selectOption("ALL_ROUNDER");

  await form.getByLabel("Tournament", {
    exact: true,
  }).selectOption(tournament._id);

  await form.getByLabel("Team", {
    exact: true,
  }).selectOption(team._id);

  const player = await submitMutation(
    page,
    "/api/players",
    "POST",
    form.getByRole("button", {
      name: "Create Player",
      exact: true,
    }),
    201,
  );

  expect(player._id).toBeTruthy();
  expect(player.name).toBe(name);

  await expect(
    page.getByText("Player created successfully", {
      exact: true,
    }),
  ).toBeVisible();

  return player;
}

async function scheduleMatchThroughUI(
  page,
  tournament,
  teamA,
  teamB,
) {
  const form = await openForm(
    page,
    "/admin/matches",
    "Schedule Match",
  );

  await form.getByLabel("Tournament", {
    exact: true,
  }).selectOption(tournament._id);

  await form.getByLabel("Team A", {
    exact: true,
  }).selectOption(teamA._id);

  await form.getByLabel("Team B", {
    exact: true,
  }).selectOption(teamB._id);

  const matchDate = new Date(
    (
      new Date(tournament.startDate).getTime() +
      new Date(tournament.endDate).getTime()
    ) / 2,
  ).toISOString().slice(0, 16);

  await form.getByLabel("Match Date and Time", {
    exact: true,
  }).fill(matchDate);

  const match = await submitMutation(
    page,
    "/api/matches",
    "POST",
    form.getByRole("button", {
      name: "Schedule Match",
      exact: true,
    }),
    201,
  );

  expect(match._id).toBeTruthy();
  expect(match.status).toBe("SCHEDULED");

  await expect(
    page.getByText("Match scheduled successfully", {
      exact: true,
    }),
  ).toBeVisible();

  return match;
}

async function confirmLineups(
  page,
  match,
  teamA,
  teamB,
  playersA,
  playersB,
) {
  await page.goto(
    `/admin/matches/${match._id}/lineup`,
  );

  await expect(
    page.getByRole("heading", {
      name: "Playing XI",
      exact: true,
    }),
  ).toBeVisible();

  const groupA = page.getByRole("group", {
    name: `${teamA.name} players`,
    exact: true,
  });

  const groupB = page.getByRole("group", {
    name: `${teamB.name} players`,
    exact: true,
  });

  for (const player of playersA) {
    await groupA.getByRole("checkbox", {
      name: player.name,
    }).check();
  }

  for (const player of playersB) {
    await groupB.getByRole("checkbox", {
      name: player.name,
    }).check();
  }

  await expect(
    page.getByText("22/22 players selected", {
      exact: true,
    }),
  ).toBeVisible();

  return submitMutation(
    page,
    `/api/matches/${match._id}/lineup`,
    "PUT",
    page.getByRole("button", {
      name: "Confirm Playing XI",
      exact: true,
    }),
    200,
    true,
  );
}

// --------------------------------------------------
// Scorer helpers
// --------------------------------------------------

async function startMatchThroughUI(page, match, teamA) {
  await page.goto(`/scorer/matches/${match._id}`);

  const form = page.locator(".scorer-toss-form");

  await expect(form).toBeVisible();

  await form.getByRole("radio", {
    name: teamA.name,
    exact: true,
  }).check();

  await form.getByRole("radio", {
    name: "Bat First",
    exact: true,
  }).check();

  return submitMutation(
    page,
    `/api/matches/${match._id}/start`,
    "POST",
    form.getByRole("button", {
      name: "Start Match",
      exact: true,
    }),
    200,
    true,
  );
}

async function configureOpeningPlayers(
  page,
  inningsId,
  striker,
  nonStriker,
  bowler,
) {
  const form = page.locator(".opening-players-form");

  await expect(form).toBeVisible();

  await form.getByLabel("Striker", {
    exact: true,
  }).selectOption(striker._id);

  await form.getByLabel("Non-Striker", {
    exact: true,
  }).selectOption(nonStriker._id);

  await form.getByLabel("Opening Bowler", {
    exact: true,
  }).selectOption(bowler._id);

  const innings = await submitMutation(
    page,
    `/api/innings/${inningsId}/setup`,
    "POST",
    form.getByRole("button", {
      name: "Confirm Opening Players",
      exact: true,
    }),
    200,
    true,
  );

  expect(innings.currentStriker).toBe(striker._id);
  expect(innings.currentNonStriker).toBe(nonStriker._id);
  expect(innings.currentBowler).toBe(bowler._id);

  await expect(
    page.getByRole("heading", {
      name: "Record Delivery",
      exact: true,
    }),
  ).toBeVisible();
}

async function completeInningsThroughUI(
  page,
  inningsId,
  buttonName,
) {
  const card = page.locator(".scoring-ready-card");

  await expect(card).toBeVisible();

  return submitMutation(
    page,
    `/api/innings/${inningsId}/complete`,
    "POST",
    card.getByRole("button", {
      name: buttonName,
      exact: true,
    }),
    200,
    true,
  );
}

async function expectProfileStat(page, label, value) {
  const overview = page.locator(
    ".player-overview-grid",
  );

  const stat = overview.locator(".stat-card").filter({
    has: page.getByText(label, {
      exact: true,
    }),
  });

  await expect(
    stat.locator(".stat-card-value"),
  ).toHaveText(String(value));
}

// --------------------------------------------------
// Integrated tournament workflow
// --------------------------------------------------

test.describe("Full-Stack Cricket Tournament Workflow", () => {
  test.setTimeout(300000);

  test("completes the entire tournament lifecycle across admin, scorer and public analytics", async ({
    page,
    request,
  }) => {
    const token = randomUUID().slice(0, 8);

    // ----------------------------------------------
    // PHASE 1: Tournament creation
    // ----------------------------------------------

    const tournament = await test.step(
      "Create a custom tournament through admin UI",
      async () => {
        return createTournamentThroughUI(
          page,
          `E2E Integrated Cup ${token}`,
        );
      },
    );

    // ----------------------------------------------
    // PHASE 2: Team registration
    // ----------------------------------------------

    const { teamA, teamB } = await test.step(
      "Register both participating teams",
      async () => {
        const teamA = await createTeamThroughUI(
          page,
          tournament,
          `Integrated Alpha ${token}`,
          "IAL",
        );

        const teamB = await createTeamThroughUI(
          page,
          tournament,
          `Integrated Bravo ${token}`,
          "IBR",
        );

        return { teamA, teamB };
      },
    );

    // ----------------------------------------------
    // PHASE 3: Player registration
    // ----------------------------------------------

    const { playersA, playersB } = await test.step(
      "Register players and prepare complete squads",
      async () => {
        // Verify actual admin player creation.

        const playerA = await createPlayerThroughUI(
          page,
          tournament,
          teamA,
          `Alpha Captain ${token}`,
        );

        const playerB = await createPlayerThroughUI(
          page,
          tournament,
          teamB,
          `Bravo Captain ${token}`,
        );

        const playersA = [playerA];
        const playersB = [playerB];

        // Prepare the remaining squad members
        // using the existing real API fixtures.

        for (let index = 1; index <= 10; index += 1) {
          const number = String(index).padStart(2, "0");

          const [nextA, nextB] = await Promise.all([
            createTestPlayer(request, teamA._id, {
              name: `Alpha Squad ${number} ${token}`,
              role: "ALL_ROUNDER",
            }),

            createTestPlayer(request, teamB._id, {
              name: `Bravo Squad ${number} ${token}`,
              role: "ALL_ROUNDER",
            }),
          ]);

          playersA.push(nextA);
          playersB.push(nextB);
        }

        expect(playersA).toHaveLength(11);
        expect(playersB).toHaveLength(11);

        return { playersA, playersB };
      },
    );

    // ----------------------------------------------
    // PHASE 4: Match scheduling
    // ----------------------------------------------

    const match = await test.step(
      "Schedule the tournament match",
      async () => {
        return scheduleMatchThroughUI(
          page,
          tournament,
          teamA,
          teamB,
        );
      },
    );

    // ----------------------------------------------
    // PHASE 5: Playing XI
    // ----------------------------------------------

    await test.step(
      "Configure and confirm both Playing XI lineups",
      async () => {
        const saved = await confirmLineups(
          page,
          match,
          teamA,
          teamB,
          playersA,
          playersB,
        );

        expect(saved.teamAPlayers).toHaveLength(11);
        expect(saved.teamBPlayers).toHaveLength(11);

        expect(saved.teamAPlayers).toEqual(
          expect.arrayContaining(
            playersA.map((player) => player._id),
          ),
        );

        expect(saved.teamBPlayers).toEqual(
          expect.arrayContaining(
            playersB.map((player) => player._id),
          ),
        );
      },
    );

    // ----------------------------------------------
    // PHASE 6: Toss and match initialization
    // ----------------------------------------------

    const firstInnings = await test.step(
      "Start the match and configure opening players",
      async () => {
        const started = await startMatchThroughUI(
          page,
          match,
          teamA,
        );

        expect(started.match.status).toBe("LIVE");

        expect(started.innings.battingTeam)
          .toBe(teamA._id);

        const innings = started.innings;

        await configureOpeningPlayers(
          page,
          innings._id,
          playersA[0],
          playersA[1],
          playersB[0],
        );

        // Tournament lifecycle must now be LIVE.

        const liveTournament = await readScoringResource(
          request,
          `/api/tournaments/${tournament._id}`,
        );

        expect(liveTournament.status).toBe("LIVE");

        return innings;
      },
    );

    // ----------------------------------------------
    // PHASE 7: First innings
    // ----------------------------------------------

    const secondInnings = await test.step(
      "Score and complete the first innings",
      async () => {
        await recordScoringDelivery(
          page,
          firstInnings._id,
          "Four (4)",
        );

        let result;

        for (let index = 0; index < 5; index += 1) {
          result = await recordScoringDelivery(
            page,
            firstInnings._id,
            "Record dot ball",
          );
        }

        expect(result.innings.totalRuns).toBe(4);
        expect(result.innings.wickets).toBe(0);
        expect(result.innings.legalBalls).toBe(6);

        expect(result.readyToComplete).toBe(true);

        const completed = await completeInningsThroughUI(
          page,
          firstInnings._id,
          "Complete First Innings",
        );

        expect(completed.firstInnings.status)
          .toBe("COMPLETED");

        expect(completed.secondInnings.target).toBe(5);

        expect(completed.secondInnings.battingTeam)
          .toBe(teamB._id);

        return completed.secondInnings;
      },
    );

    // ----------------------------------------------
    // PHASE 8: Second innings and run chase
    // ----------------------------------------------

    await test.step(
      "Complete a successful run chase with one wicket",
      async () => {
        await configureOpeningPlayers(
          page,
          secondInnings._id,
          playersB[0],
          playersB[1],
          playersA[0],
        );

        // First delivery: wicket.

        await page.getByRole("button", {
          name: "Wicket",
          exact: true,
        }).click();

        await page.getByLabel("Dismissal Type")
          .selectOption("BOWLED");

        page.once("dialog", (dialog) => dialog.accept());

        const wicket = await recordScoringDelivery(
          page,
          secondInnings._id,
          "Confirm Wicket",
        );

        expect(wicket.innings.wickets).toBe(1);

        // Select the replacement batsman.

        const nextBatsman = page
          .locator(".next-player-card")
          .filter({
            has: page.getByRole("heading", {
              name: "Select Next Batsman",
              exact: true,
            }),
          });

        await nextBatsman.getByLabel("Striker", {
          exact: true,
        }).selectOption(playersB[2]._id);

        await submitMutation(
          page,
          `/api/innings/${secondInnings._id}/batsman`,
          "POST",
          nextBatsman.getByRole("button", {
            name: "Confirm Next Batsman",
            exact: true,
          }),
          200,
          true,
        );

        // Second delivery: boundary.

        await recordScoringDelivery(
          page,
          secondInnings._id,
          "Four (4)",
        );

        // Third delivery: winning single.

        const winningBall = await recordScoringDelivery(
          page,
          secondInnings._id,
          "Record 1 non-boundary runs",
        );

        expect(winningBall.innings.totalRuns).toBe(5);
        expect(winningBall.innings.wickets).toBe(1);
        expect(winningBall.innings.legalBalls).toBe(3);

        expect(winningBall.readyToComplete).toBe(true);

        const result = await completeInningsThroughUI(
          page,
          secondInnings._id,
          "Complete Match",
        );

        expect(result.match.status).toBe("COMPLETED");

        expect(result.result.type).toBe("WIN");
        expect(result.result.winnerTeam).toBe(teamB._id);
        expect(result.result.margin).toBe(9);
        expect(result.result.marginType).toBe("WICKETS");

        await expect(
          page.getByRole("heading", {
            name: "Match Completed",
            exact: true,
          }),
        ).toBeVisible();
      },
    );

    // ----------------------------------------------
    // PHASE 9: Public match scorecard
    // ----------------------------------------------

    await test.step(
      "Verify final scores and official public result",
      async () => {
        await page.getByRole("link", {
          name: "View Public Scorecard",
          exact: true,
        }).click();

        await expect(
          page.getByRole("heading", {
            name: "Match Centre",
            exact: true,
          }),
        ).toBeVisible();

        await expect(
          page.locator(".summary-result"),
        ).toHaveText(
          `${teamB.name} won by 9 wickets`,
        );

        const summaryA = page.locator(".summary-team")
          .filter({
            has: page.getByRole("heading", {
              name: teamA.name,
              exact: true,
            }),
          });

        const summaryB = page.locator(".summary-team")
          .filter({
            has: page.getByRole("heading", {
              name: teamB.name,
              exact: true,
            }),
          });

        await expect(
          summaryA.locator(".summary-team-score"),
        ).toHaveText("4/0");

        await expect(
          summaryB.locator(".summary-team-score"),
        ).toHaveText("5/1");

        await expect(
          summaryA.locator(".summary-overs"),
        ).toHaveText("1.0 / 1 overs");

        await expect(
          summaryB.locator(".summary-overs"),
        ).toHaveText("0.3 / 1 overs");

        // Verify persisted scorecard.

        const scorecard = await readScoringResource(
          request,
          `/api/matches/${match._id}/scorecard`,
        );

        expect(scorecard.match.status).toBe("COMPLETED");
        expect(scorecard.innings).toHaveLength(2);

        expect(scorecard.innings[0].totalRuns).toBe(4);
        expect(scorecard.innings[1].totalRuns).toBe(5);
      },
    );

    // ----------------------------------------------
    // PHASE 10: Tournament analytics
    // ----------------------------------------------

    await test.step(
      "Verify tournament standings, NRR and leaderboards",
      async () => {
        await page.goto(
          `/tournaments/${tournament._id}`,
        );

        const table = page.getByRole("table", {
          name: "Tournament points table",
          exact: true,
        });

        const winnerRow = table.getByRole("row").filter({
          has: page.getByRole("link", {
            name: teamB.name,
            exact: true,
          }),
        });

        const loserRow = table.getByRole("row").filter({
          has: page.getByRole("link", {
            name: teamA.name,
            exact: true,
          }),
        });

        await expect(winnerRow).toBeVisible();

        // Columns:
        // Rank, Played, Won, Lost, Tied,
        // No Result, NRR, Points.
        // Team name uses the rowheader role.

        await expect(
          winnerRow.getByRole("cell"),
        ).toHaveText([
          "1",
          "1",
          "1",
          "0",
          "0",
          "0",
          "+6.000",
          "2",
        ]);

        await expect(
          loserRow.getByRole("cell"),
        ).toHaveText([
          "2",
          "1",
          "0",
          "1",
          "0",
          "0",
          "-6.000",
          "0",
        ]);

        // Most runs: replacement batsman scored five.

        const leadingBatsman = page.getByRole("list", {
          name: "Most Runs",
          exact: true,
        }).getByRole("listitem").first();

        await expect(
          leadingBatsman.getByRole("link", {
            name: playersB[2].name,
            exact: true,
          }),
        ).toBeVisible();

        await expect(
          leadingBatsman.locator(
            ".leaderboard-value strong",
          ),
        ).toHaveText("5");

        // Most wickets: Team A's opening bowler.

        const leadingBowler = page.getByRole("list", {
          name: "Most Wickets",
          exact: true,
        }).getByRole("listitem").first();

        await expect(
          leadingBowler.getByRole("link", {
            name: playersA[0].name,
            exact: true,
          }),
        ).toBeVisible();

        await expect(
          leadingBowler.locator(
            ".leaderboard-value strong",
          ),
        ).toHaveText("1");
      },
    );

    // ----------------------------------------------
    // PHASE 11: Individual player analytics
    // ----------------------------------------------

    await test.step(
      "Verify tournament-specific player performance",
      async () => {
        // Winning batsman.

        await page.goto(
          `/players/${playersB[2]._id}`,
        );

        await expect(
          page.getByRole("heading", {
            name: playersB[2].name,
            exact: true,
          }),
        ).toBeVisible();

        await expectProfileStat(
          page,
          "Completed Matches",
          1,
        );

        await expectProfileStat(
          page,
          "Total Runs",
          5,
        );

        // Team A captain scored four runs
        // and took one wicket.

        await page.goto(
          `/players/${playersA[0]._id}`,
        );

        await expect(
          page.getByRole("heading", {
            name: playersA[0].name,
            exact: true,
          }),
        ).toBeVisible();

        await expectProfileStat(
          page,
          "Completed Matches",
          1,
        );

        await expectProfileStat(
          page,
          "Total Runs",
          4,
        );

        await expectProfileStat(
          page,
          "Total Wickets",
          1,
        );
      },
    );

    // ----------------------------------------------
    // PHASE 12: Tournament completion
    // ----------------------------------------------

    await test.step(
      "Finalize tournament and verify completed state",
      async () => {
        await page.goto("/admin/tournaments");

        const tournamentRow = page.getByRole("table", {
          name: "Tournaments",
          exact: true,
        }).getByRole("row").filter({
          has: page.getByRole("rowheader", {
            name: tournament.name,
            exact: true,
          }),
        });

        const completed = await submitMutation(
          page,
          `/api/tournaments/${tournament._id}/complete`,
          "POST",
          tournamentRow.getByRole("button", {
            name: "Complete",
            exact: true,
          }),
          200,
          true,
        );

        expect(completed.status).toBe("COMPLETED");
        expect(completed.completedAt).toBeTruthy();

        await expect(
          page.getByText(
            "Tournament completed successfully",
            { exact: true },
          ),
        ).toBeVisible();

        await expect(
          tournamentRow.getByText("Completed", {
            exact: true,
          }),
        ).toBeVisible();

        // Public tournament must reflect completion.

        await page.goto(
          `/tournaments/${tournament._id}`,
        );

        await expect(
          page.locator(
            ".tournament-overview .status-badge",
          ),
        ).toHaveText("Completed");

        await expect(
          page.getByText("Auto-refresh stopped", {
            exact: true,
          }),
        ).toBeVisible();

        const persisted = await readScoringResource(
          request,
          `/api/tournaments/${tournament._id}`,
        );

        expect(persisted.status).toBe("COMPLETED");
      },
    );
  });
});