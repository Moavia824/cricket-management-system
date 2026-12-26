import { test, expect } from "@playwright/test";

import {
  createTestTournament,
  createTestTeam,
  createTestPlayer,
  createTestMatch,
} from "./helpers/testData.js";

test.describe("Test Data Fixtures", () => {
  test("creates related tournament, teams, players and match", async ({
    request,
  }) => {
    const tournament =
      await createTestTournament(request);

    const teamA = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Mumbai Warriors",
        shortName: "MW",
      }
    );

    const teamB = await createTestTeam(
      request,
      tournament._id,
      {
        name: "Delhi Titans",
        shortName: "DT",
      }
    );

    const playerA = await createTestPlayer(
      request,
      teamA._id,
      {
        name: "Mumbai Player 1",
        role: "BATSMAN",
      }
    );

    const playerB = await createTestPlayer(
      request,
      teamB._id,
      {
        name: "Delhi Player 1",
        role: "BOWLER",
      }
    );

    const match = await createTestMatch(
      request,
      {
        tournamentId: tournament._id,
        teamAId: teamA._id,
        teamBId: teamB._id,
        matchDate: tournament.startDate,
      }
    );

    expect(teamA.tournament).toBe(
      tournament._id
    );

    expect(teamB.tournament).toBe(
      tournament._id
    );

    expect(playerA.team).toBe(teamA._id);
    expect(playerB.team).toBe(teamB._id);

    expect(match.status).toBe("SCHEDULED");

    const response = await request.get(
      `/api/matches/${match._id}`
    );

    expect(response.ok()).toBeTruthy();

    const body = await response.json();

    expect(body.success).toBe(true);

    expect(body.data.tournament._id).toBe(
      tournament._id
    );

    expect(body.data.teamA._id).toBe(
      teamA._id
    );

    expect(body.data.teamB._id).toBe(
      teamB._id
    );
  });
});