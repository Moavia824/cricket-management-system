
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Innings = require("../models/Innings");
const BallEvent = require("../models/BallEvent");
const Player = require("../models/Player");
const Team = require("../models/Team");
const Tournament = require("../models/Tournament");

const asyncHandler = require("../utils/asyncHandler");

const {
  buildInningsScorecard
} = require("../services/scorecardService");

const getMatchScorecard = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await mongoose.connection.transaction(
    async (session) => {

      // 1. Fetch match

      const match = await Match.findOne({
        _id: id,
        isDeleted: false
      }).session(session).lean();

      if (!match) {
        return {
          statusCode: 404,
          body: {
            success: false,
            message: "Match not found"
          }
        };
      }

      // 2. Fetch all innings

      const innings = await Innings.find({
        match: id
      })
        .sort({ inningsNumber: 1 })
        .session(session)
        .lean();

      const inningsIds = innings.map(
        (item) => item._id
      );

      // 3. Fetch all active deliveries in one query

      const deliveries = await BallEvent.find({
        innings: { $in: inningsIds },
        isUndone: false
      })
        .sort({ innings: 1, sequence: 1 })
        .session(session)
        .lean();

      // 4. Collect unique player IDs

      const playerIds = new Set([
        ...(match.teamAPlayers || []).map(String),
        ...(match.teamBPlayers || []).map(String)
      ]);

      for (const ball of deliveries) {
        playerIds.add(String(ball.striker));
        playerIds.add(String(ball.nonStriker));
        playerIds.add(String(ball.bowler));

        if (ball.wicket?.playerOut) {
          playerIds.add(String(ball.wicket.playerOut));
        }

        if (ball.wicket?.fielder) {
          playerIds.add(String(ball.wicket.fielder));
        }
      }

      // 5. Fetch player names in bulk

      const players = await Player.find({
        _id: { $in: [...playerIds] }
      })
        .select("name")
        .session(session)
        .lean();

      const playerNames = new Map(
        players.map((player) => [
          String(player._id),
          player.name
        ])
      );

      // 6. Fetch team details

      const teams = await Team.find({
        _id: { $in: [match.teamA, match.teamB] }
      })
        .select("name shortName")
        .session(session)
        .lean();

      const teamMap = new Map(
        teams.map((team) => [
          String(team._id),
          team
        ])
      );

      // 7. Fetch tournament details

      const tournament = await Tournament.findById(
        match.tournament
      )
        .select("name format overs")
        .session(session)
        .lean();

      // 8. Group deliveries by innings

      const deliveriesByInnings = new Map();

      for (const ball of deliveries) {
        const inningsId = String(ball.innings);

        if (!deliveriesByInnings.has(inningsId)) {
          deliveriesByInnings.set(inningsId, []);
        }

        deliveriesByInnings.get(inningsId).push(ball);
      }

      // 9. Generate scorecard for each innings

      const scorecards = innings.map((item) => {

        const battingLineup =
          String(item.battingTeam) === String(match.teamA)
            ? match.teamAPlayers
            : match.teamBPlayers;

        const scorecard = buildInningsScorecard(
          item,
          deliveriesByInnings.get(String(item._id)) || [],
          playerNames,
          battingLineup || []
        );

        return {
          ...scorecard,
          battingTeam:
            teamMap.get(String(item.battingTeam)) || null,

          bowlingTeam:
            teamMap.get(String(item.bowlingTeam)) || null
        };
      });

      // 10. Format match result

      const matchResult = match.result
        ? {
            ...match.result,
            winnerTeam: match.result.winnerTeam
              ? teamMap.get(String(match.result.winnerTeam)) || null
              : null
          }
        : null;

      // 11. Return complete match scorecard

      return {
        statusCode: 200,
        body: {
          success: true,
          data: {
            match: {
              _id: match._id,
              tournament,

              teamA:
                teamMap.get(String(match.teamA)) || null,

              teamB:
                teamMap.get(String(match.teamB)) || null,

              matchDate: match.matchDate,
              status: match.status,

              tossWinner: match.tossWinner
                ? teamMap.get(String(match.tossWinner)) || null
                : null,

              tossDecision: match.tossDecision,
              startedAt: match.startedAt,
              completedAt: match.completedAt,
              result: matchResult
            },

            innings: scorecards
          }
        }
      };
    },
    {
      readConcern: {
        level: "snapshot"
      }
    }
  );

  return res.status(result.statusCode).json(result.body);
});

module.exports = {
  getMatchScorecard
};
