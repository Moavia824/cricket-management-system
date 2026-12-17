
const mongoose = require("mongoose");

const Team = require("../models/Team");
const Match = require("../models/Match");
const Innings = require("../models/Innings");

const POINTS = {
  WIN: 2,
  LOSS: 0,
  TIE: 1,
  NO_RESULT: 1
};

// Convert innings deliveries into NRR-eligible balls

const getEffectiveBalls = (innings) => {
  if (innings.wickets >= 10) {
    return innings.oversLimit * 6;
  }

  return innings.legalBalls;
};

// Pure business logic function

const buildPointsTable = (teams, matches, innings) => {

  const standings = new Map();
  const inningsByMatch = new Map();

  // 1. Initialize team standings

  for (const team of teams) {
    standings.set(String(team._id), {
      teamId: String(team._id),
      name: team.name,
      shortName: team.shortName,
      isDeleted: team.isDeleted || false,

      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,

      runsScored: 0,
      ballsFaced: 0,
      runsConceded: 0,
      ballsBowled: 0
    });
  }

  // 2. Group innings by match

  for (const item of innings) {
    const matchId = String(item.match);

    if (!inningsByMatch.has(matchId)) {
      inningsByMatch.set(matchId, []);
    }

    inningsByMatch.get(matchId).push(item);
  }

  // 3. Process eligible matches

  for (const match of matches) {

    if (match.isDeleted) continue;

    if (
      !["COMPLETED", "ABANDONED"].includes(
        match.status
      )
    ) {
      continue;
    }

    const teamA = standings.get(
      String(match.teamA)
    );

    const teamB = standings.get(
      String(match.teamB)
    );

    if (!teamA || !teamB || teamA === teamB) {
      throw new Error("Invalid match teams");
    }

    // 4. Handle abandoned matches

    if (match.status === "ABANDONED") {

      teamA.played += 1;
      teamB.played += 1;

      teamA.noResult += 1;
      teamB.noResult += 1;

      teamA.points += POINTS.NO_RESULT;
      teamB.points += POINTS.NO_RESULT;

      // Abandoned matches do not affect NRR

      continue;
    }

    // 5. Validate completed match result

    const result = match.result;

    if (
      !result ||
      !["WIN", "TIE"].includes(result.type)
    ) {
      throw new Error(
        "Completed match has an invalid result"
      );
    }

    const matchInnings =
      inningsByMatch.get(String(match._id)) || [];

    if (
      matchInnings.length !== 2 ||
      matchInnings.some(
        (item) => item.status !== "COMPLETED"
      )
    ) {
      throw new Error(
        "Completed match has inconsistent innings"
      );
    }

    teamA.played += 1;
    teamB.played += 1;

    // 6. Allocate points

    if (result.type === "TIE") {

      teamA.tied += 1;
      teamB.tied += 1;

      teamA.points += POINTS.TIE;
      teamB.points += POINTS.TIE;

    } else {

      const winnerId = String(result.winnerTeam);

      if (
        winnerId !== teamA.teamId &&
        winnerId !== teamB.teamId
      ) {
        throw new Error("Invalid match winner");
      }

      const winner =
        winnerId === teamA.teamId
          ? teamA
          : teamB;

      const loser =
        winner === teamA
          ? teamB
          : teamA;

      winner.won += 1;
      loser.lost += 1;

      winner.points += POINTS.WIN;
      loser.points += POINTS.LOSS;
    }

    // 7. Accumulate NRR statistics

    for (const item of matchInnings) {

      const battingTeam = standings.get(
        String(item.battingTeam)
      );

      const bowlingTeam = standings.get(
        String(item.bowlingTeam)
      );

      const validTeams =
        (
          battingTeam === teamA &&
          bowlingTeam === teamB
        ) ||
        (
          battingTeam === teamB &&
          bowlingTeam === teamA
        );

      if (!validTeams) {
        throw new Error("Invalid innings teams");
      }

      const effectiveBalls =
        getEffectiveBalls(item);

      battingTeam.runsScored += item.totalRuns;
      battingTeam.ballsFaced += effectiveBalls;

      bowlingTeam.runsConceded += item.totalRuns;
      bowlingTeam.ballsBowled += effectiveBalls;
    }
  }

  // 8. Calculate net run rate

  const table = [...standings.values()]

    // Retain historical teams that played matches

    .filter(
      (team) => !team.isDeleted || team.played > 0
    )

    .map((team) => {

      const canCalculateNRR =
        team.ballsFaced > 0 &&
        team.ballsBowled > 0;

      const rawNRR = canCalculateNRR
        ? (
            team.runsScored * 6 /
            team.ballsFaced
          ) - (
            team.runsConceded * 6 /
            team.ballsBowled
          )
        : null;

      return {
        ...team,
        rawNRR
      };
    });

  // 9. Sort the points table

  table.sort((a, b) =>
    b.points - a.points ||
    b.won - a.won ||
    (b.rawNRR ?? 0) - (a.rawNRR ?? 0) ||
    a.name.localeCompare(b.name) ||
    a.teamId.localeCompare(b.teamId)
  );

  // 10. Generate ranks and round NRR

  return table.map((team, index) => {

    const { rawNRR, ...stats } = team;

    return {
      rank: index + 1,
      ...stats,

      netRunRate: rawNRR !== null
        ? Number(rawNRR.toFixed(3))
        : null
    };
  });
};

// Database access function

const getTournamentPointsTable = async (tournamentId) => {

  return mongoose.connection.transaction(
    async (session) => {

      const teams = await Team.find({
        tournament: tournamentId
      })
        .select("name shortName isDeleted")
        .session(session)
        .lean();

      const matches = await Match.find({
        tournament: tournamentId,
        isDeleted: false,

        status: {
          $in: ["COMPLETED", "ABANDONED"]
        }
      })
        .session(session)
        .lean();

      const completedMatchIds = matches
        .filter(
          (match) => match.status === "COMPLETED"
        )
        .map((match) => match._id);

      const innings = await Innings.find({
        match: { $in: completedMatchIds }
      })
        .session(session)
        .lean();

      return buildPointsTable(
        teams,
        matches,
        innings
      );
    },
    {
      readConcern: {
        level: "snapshot"
      }
    }
  );
};

module.exports = {
  getEffectiveBalls,
  buildPointsTable,
  getTournamentPointsTable
};
