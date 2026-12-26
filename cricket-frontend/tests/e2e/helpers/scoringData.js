import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./testData.js";

function uniqueName(prefix) {
  return `${prefix} ${randomUUID().slice(0, 8)}`;
}

export async function createScoringFixture(
  request,
  {
    overs = 2,
    withLineup = true,
  } = {}
) {
  const tournament =
    await createTestTournament(request, {
      format: "Custom",
      overs,
    });

  const teamA = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Scorer Team A"),
      shortName: "STA",
    }
  );

  const teamB = await createTestTeam(
    request,
    tournament._id,
    {
      name: uniqueName("E2E Scorer Team B"),
      shortName: "STB",
    }
  );

  const playersA = [];
  const playersB = [];

  if (withLineup) {
    for (let index = 1; index <= 11; index++) {
      const [playerA, playerB] =
        await Promise.all([
          createTestPlayer(
            request,
            teamA._id,
            {
              name: uniqueName(
                `E2E Scorer A Player ${index}`
              ),
              role: "ALL_ROUNDER",
            }
          ),

          createTestPlayer(
            request,
            teamB._id,
            {
              name: uniqueName(
                `E2E Scorer B Player ${index}`
              ),
              role: "ALL_ROUNDER",
            }
          ),
        ]);

      playersA.push(playerA);
      playersB.push(playerB);
    }
  }

  const matchDate = new Date(
    (new Date(tournament.startDate).getTime() +
      new Date(tournament.endDate).getTime()) /
      2
  ).toISOString();

  const match = await createTestMatch(
    request,
    {
      tournamentId: tournament._id,
      teamAId: teamA._id,
      teamBId: teamB._id,
      matchDate,
    }
  );

  if (withLineup) {
    const response = await request.put(
      `/api/matches/${match._id}/lineup`,
      {
        data: {
          teamAPlayers: playersA.map(
            (player) => player._id
          ),

          teamBPlayers: playersB.map(
            (player) => player._id
          ),
        },
      }
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(
      body.data.teamAPlayers
    ).toHaveLength(11);

    expect(
      body.data.teamBPlayers
    ).toHaveLength(11);
  }

  return {
    tournament,
    teamA,
    teamB,
    playersA,
    playersB,
    match,
    matchDate,
  };
}

export async function startScoringFixture(
  request,
  fixture,
  {
    tossWinner = fixture.teamA._id,
    tossDecision = "BAT",
  } = {}
) {
  const response = await request.post(
    `/api/matches/${fixture.match._id}/start`,
    {
      data: {
        tossWinner,
        tossDecision,
      },
    }
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  expect(body.data.match.status).toBe(
    "LIVE"
  );

  expect(body.data.innings._id).toBeTruthy();

  expect(body.data.innings.inningsNumber).toBe(
    1
  );

  return {
    ...fixture,

    match: body.data.match,
    innings: body.data.innings,
  };
}

export async function setupScoringFixture(
  request,
  fixture
) {
  const battingTeamId =
    fixture.innings.battingTeam?._id ||
    fixture.innings.battingTeam;

  const isTeamABatting =
    battingTeamId === fixture.teamA._id;

  const battingPlayers = isTeamABatting
    ? fixture.playersA
    : fixture.playersB;

  const bowlingPlayers = isTeamABatting
    ? fixture.playersB
    : fixture.playersA;

  expect(
    battingPlayers.length
  ).toBeGreaterThanOrEqual(2);

  expect(
    bowlingPlayers.length
  ).toBeGreaterThanOrEqual(1);

  const openingPlayers = {
    striker: battingPlayers[0]._id,

    nonStriker: battingPlayers[1]._id,

    bowler: bowlingPlayers[0]._id,
  };

  const response = await request.post(
    `/api/innings/${fixture.innings._id}/setup`,
    {
      data: openingPlayers,
    }
  );

  expect(response.status()).toBe(200);

  const body = await response.json();

  expect(body.success).toBe(true);

  expect(body.data.currentStriker).toBe(
    openingPlayers.striker
  );

  expect(body.data.currentNonStriker).toBe(
    openingPlayers.nonStriker
  );

  expect(body.data.currentBowler).toBe(
    openingPlayers.bowler
  );

  return {
    ...fixture,

    innings: body.data,

    openingPlayers,
  };
}

export async function readScoringResource(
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

export async function recordScoringDelivery(
  page,
  inningsId,
  buttonName
) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/innings/${inningsId}/deliveries` &&
        response.request().method() === "POST"
    ),

    page
      .getByRole("button", {
        name: buttonName,
        exact: true,
      })
      .click(),
  ]);

  expect(response.status()).toBe(201);

  const body = await response.json();

  expect(body.success).toBe(true);
  expect(body.data.ballEvent._id).toBeTruthy();

  expect(
    body.data.ballEvent.clientEventId
  ).toBeTruthy();

  const innings = body.data.innings;

  expect(innings._id).toBe(inningsId);

  // Wait for refreshed scoreboard state
  // before allowing the next delivery.
  const scoreboard = page.locator(
    ".scorer-scoreboard"
  );

  await expect(
    scoreboard.locator(
      ".scorer-scoreboard-score"
    )
  ).toHaveText(
    `${innings.totalRuns}/${innings.wickets}`
  );

  await expect(
    scoreboard.getByText(
      `${body.data.overs} / ${innings.oversLimit} overs`,
      { exact: true }
    )
  ).toBeVisible();

  await expect(
    page.getByText(
      "Delivery recorded successfully",
      { exact: true }
    )
  ).toBeVisible();

  return body.data;
}