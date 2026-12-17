
const mongoose = require("mongoose");

const Tournament = require("../models/Tournament");
const Team = require("../models/Team");
const Match = require("../models/Match");
const Innings = require("../models/Innings");

const {
  formatOvers
} = require("./scorecardService");

const getDashboardData = async (limit = 10) => {

  const now = new Date();

  return mongoose.connection.transaction(
    async (session) => {

      // 1. Fetch match categories

      const [matchGroups] = await Match.aggregate([

        {
          $match: {
            isDeleted: false,

            $or: [
              {
                status: "LIVE"
              },
              {
                status: "SCHEDULED",
                matchDate: { $gte: now }
              },
              {
                status: "COMPLETED",
                "result.type": {
                  $in: ["WIN", "TIE"]
                }
              }
            ]
          }
        },

        // Verify parent tournament

        {
          $lookup: {
            from: Tournament.collection.name,
            localField: "tournament",
            foreignField: "_id",
            as: "tournament"
          }
        },

        {
          $unwind: "$tournament"
        },

        {
          $match: {
            "tournament.isDeleted": false
          }
        },

        // Separate the three match categories

        {
          $facet: {

            liveMatches: [
              {
                $match: {
                  status: "LIVE"
                }
              },
              {
                $sort: {
                  startedAt: -1,
                  _id: 1
                }
              },
              { $limit: limit }
            ],

            upcomingMatches: [
              {
                $match: {
                  status: "SCHEDULED"
                }
              },
              {
                $sort: {
                  matchDate: 1,
                  _id: 1
                }
              },
              { $limit: limit }
            ],

            recentResults: [
              {
                $match: {
                  status: "COMPLETED"
                }
              },
              {
                $sort: {
                  completedAt: -1,
                  _id: 1
                }
              },
              { $limit: limit }
            ]
          }
        }
      ]).session(session);

      const groups = matchGroups || {
        liveMatches: [],
        upcomingMatches: [],
        recentResults: []
      };

      // 2. Collect match IDs

      const allMatches = [
        ...groups.liveMatches,
        ...groups.upcomingMatches,
        ...groups.recentResults
      ];

      const matchIds = allMatches.map(
        (match) => match._id
      );

      // Collect unique team IDs

      const teamIds = [
        ...new Set(
          allMatches.flatMap((match) => [
            String(match.teamA),
            String(match.teamB)
          ])
        )
      ];

      // 3. Fetch team details in bulk

      const teams = await Team.find({
        _id: { $in: teamIds }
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

      // 4. Fetch innings summaries

      const innings = await Innings.find({
        match: { $in: matchIds }
      })
        .sort({ inningsNumber: 1 })
        .session(session)
        .lean();

      const inningsMap = new Map();

      for (const item of innings) {

        const matchId = String(item.match);

        if (!inningsMap.has(matchId)) {
          inningsMap.set(matchId, []);
        }

        const scoringFinished =
          item.status === "COMPLETED" ||
          item.wickets >= 10 ||
          item.legalBalls >= item.oversLimit * 6 ||
          (
            item.target !== null &&
            item.totalRuns >= item.target
          );

        inningsMap.get(matchId).push({
          inningsId: item._id,
          inningsNumber: item.inningsNumber,

          battingTeam:
            teamMap.get(String(item.battingTeam)) ||
            null,

          totalRuns: item.totalRuns,
          wickets: item.wickets,

          overs: formatOvers(item.legalBalls),
          oversLimit: item.oversLimit,
          target: item.target,
          status: item.status,

          runsNeeded: item.target !== null
            ? Math.max(0, item.target - item.totalRuns)
            : null,

          remainingBalls: scoringFinished
            ? 0
            : Math.max(
                0,
                item.oversLimit * 6 - item.legalBalls
              )
        });
      }

      // 5. Format match summaries

      const formatMatch = (match) => ({

        _id: match._id,

        tournament: {
          _id: match.tournament._id,
          name: match.tournament.name,
          format: match.tournament.format
        },

        teamA:
          teamMap.get(String(match.teamA)) || null,

        teamB:
          teamMap.get(String(match.teamB)) || null,

        matchDate: match.matchDate,
        status: match.status,

        startedAt: match.startedAt ?? null,
        completedAt: match.completedAt ?? null,

        result: match.result
          ? {
              ...match.result,

              winnerTeam: match.result.winnerTeam
                ? teamMap.get(
                    String(match.result.winnerTeam)
                  ) || null
                : null
            }
          : null,

        innings:
          inningsMap.get(String(match._id)) || []
      });

      // 6. Fetch active tournaments

      const activeTournaments =
        await Tournament.find({
          isDeleted: false,

          status: {
            $in: ["LIVE", "UPCOMING"]
          }
        })
          .select(
            "name format overs status startDate endDate"
          )
          .sort({
            startDate: 1,
            _id: 1
          })
          .limit(limit)
          .session(session)
          .lean();

      const tournamentIds = activeTournaments.map(
        (tournament) => tournament._id
      );

      // 7. Count registered teams

      const teamCounts = await Team.aggregate([
        {
          $match: {
            tournament: {
              $in: tournamentIds
            },
            isDeleted: false
          }
        },
        {
          $group: {
            _id: "$tournament",
            count: { $sum: 1 }
          }
        }
      ]).session(session);

      const teamCountMap = new Map(
        teamCounts.map((item) => [
          String(item._id),
          item.count
        ])
      );

      // 8. Count tournament matches by status

      const matchCounts = await Match.aggregate([
        {
          $match: {
            tournament: {
              $in: tournamentIds
            },
            isDeleted: false
          }
        },
        {
          $group: {
            _id: {
              tournament: "$tournament",
              status: "$status"
            },
            count: { $sum: 1 }
          }
        }
      ]).session(session);

      const matchCountMap = new Map(
        matchCounts.map((item) => [
          `${item._id.tournament}:${item._id.status}`,
          item.count
        ])
      );

      // 9. Format tournament summary

      const tournamentSummaries =
        activeTournaments.map((tournament) => {

          const id = String(tournament._id);

          const getCount = (status) =>
            matchCountMap.get(`${id}:${status}`) || 0;

          return {
            ...tournament,

            teamsCount:
              teamCountMap.get(id) || 0,

            matches: {
              total:
                getCount("SCHEDULED") +
                getCount("LIVE") +
                getCount("COMPLETED") +
                getCount("ABANDONED"),

              scheduled: getCount("SCHEDULED"),
              live: getCount("LIVE"),
              completed: getCount("COMPLETED"),
              abandoned: getCount("ABANDONED")
            }
          };
        });

      // 10. Return consolidated dashboard data

      return {
        liveMatches:
          groups.liveMatches.map(formatMatch),

        upcomingMatches:
          groups.upcomingMatches.map(formatMatch),

        recentResults:
          groups.recentResults.map(formatMatch),

        activeTournaments:
          tournamentSummaries
      };
    },

    {
      readConcern: {
        level: "snapshot"
      }
    }
  );
};

module.exports = {
  getDashboardData
};
