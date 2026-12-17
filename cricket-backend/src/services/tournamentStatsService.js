
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Innings = require("../models/Innings");
const BallEvent = require("../models/BallEvent");
const Player = require("../models/Player");

const getTournamentLeaderboards = async (
  tournamentId,
  limit = 10
) => {

  const id = new mongoose.Types.ObjectId(
    String(tournamentId)
  );

  const minimumBattingBalls = 6;
  const minimumBowlingBalls = 6;

  const creditedWickets = [
    "BOWLED",
    "CAUGHT",
    "LBW",
    "STUMPED",
    "HIT_WICKET"
  ];

  // Reusable batting aggregation

  const battingGroup = {
    $group: {
      _id: "$striker",

      runs: {
        $sum: "$runsOffBat"
      },

      balls: {
        $sum: {
          $cond: [
            {
              $eq: ["$extras.wides", 0]
            },
            1,
            0
          ]
        }
      },

      fours: {
        $sum: {
          $cond: [
            { $eq: ["$boundary", 4] },
            1,
            0
          ]
        }
      },

      sixes: {
        $sum: {
          $cond: [
            { $eq: ["$boundary", 6] },
            1,
            0
          ]
        }
      }
    }
  };

  // Reusable bowling aggregation

  const bowlingGroup = {
    $group: {
      _id: "$bowler",

      wickets: {
        $sum: {
          $cond: [
            {
              $in: [
                {
                  $ifNull: [
                    "$wicket.kind",
                    ""
                  ]
                },
                creditedWickets
              ]
            },
            1,
            0
          ]
        }
      },

      legalBalls: {
        $sum: {
          $cond: [
            "$isLegalDelivery",
            1,
            0
          ]
        }
      },

      runsConceded: {
        $sum: {
          $add: [
            "$runsOffBat",
            "$extras.wides",
            "$extras.noBalls"
          ]
        }
      }
    }
  };

  const [result] = await Match.aggregate([

    // 1. Select completed tournament matches

    {
      $match: {
        tournament: id,
        status: "COMPLETED",
        isDeleted: false,

        "result.type": {
          $in: ["WIN", "TIE"]
        }
      }
    },

    // 2. Fetch completed innings

    {
      $lookup: {
        from: Innings.collection.name,

        let: {
          matchId: "$_id"
        },

        pipeline: [
          {
            $match: {
              status: "COMPLETED",

              $expr: {
                $eq: ["$match", "$$matchId"]
              }
            }
          }
        ],

        as: "innings"
      }
    },

    {
      $unwind: "$innings"
    },

    // 3. Fetch valid deliveries

    {
      $lookup: {
        from: BallEvent.collection.name,

        let: {
          inningsId: "$innings._id"
        },

        pipeline: [
          {
            $match: {
              isUndone: false,

              $expr: {
                $eq: [
                  "$innings",
                  "$$inningsId"
                ]
              }
            }
          }
        ],

        as: "deliveries"
      }
    },

    {
      $unwind: "$deliveries"
    },

    {
      $replaceRoot: {
        newRoot: "$deliveries"
      }
    },

    // 4. Generate four leaderboards

    {
      $facet: {

        mostRuns: [
          battingGroup,

          {
            $match: {
              runs: { $gt: 0 }
            }
          },

          {
            $sort: {
              runs: -1,
              balls: 1,
              _id: 1
            }
          },

          {
            $limit: limit
          }
        ],

        mostWickets: [
          bowlingGroup,

          {
            $match: {
              wickets: { $gt: 0 }
            }
          },

          {
            $sort: {
              wickets: -1,
              runsConceded: 1,
              _id: 1
            }
          },

          {
            $limit: limit
          }
        ],

        bestStrikeRate: [
          battingGroup,

          {
            $match: {
              balls: {
                $gte: minimumBattingBalls
              }
            }
          },

          {
            $addFields: {
              strikeRate: {
                $multiply: [
                  {
                    $divide: ["$runs", "$balls"]
                  },
                  100
                ]
              }
            }
          },

          {
            $sort: {
              strikeRate: -1,
              runs: -1,
              _id: 1
            }
          },

          {
            $limit: limit
          }
        ],

        bestEconomy: [
          bowlingGroup,

          {
            $match: {
              legalBalls: {
                $gte: minimumBowlingBalls
              }
            }
          },

          {
            $addFields: {
              economyRate: {
                $divide: [
                  {
                    $multiply: [
                      "$runsConceded",
                      6
                    ]
                  },
                  "$legalBalls"
                ]
              }
            }
          },

          {
            $sort: {
              economyRate: 1,
              wickets: -1,
              _id: 1
            }
          },

          {
            $limit: limit
          }
        ]
      }
    }
  ]);

  // 5. Handle empty tournament data

  const leaderboards = result || {
    mostRuns: [],
    mostWickets: [],
    bestStrikeRate: [],
    bestEconomy: []
  };

  // 6. Collect unique player IDs

  const playerIds = new Set();

  for (const leaderboard of Object.values(leaderboards)) {
    for (const item of leaderboard) {
      playerIds.add(String(item._id));
    }
  }

  // 7. Fetch player details in bulk

  const players = await Player.find({
    _id: { $in: [...playerIds] }
  })
    .select("name team")
    .populate("team", "name shortName")
    .lean();

  const playerMap = new Map(
    players.map((player) => [
      String(player._id),
      player
    ])
  );

  // 8. Format leaderboard results

  const formatLeaderboard = (items) =>
    items.map((item, index) => {

      const { _id, ...stats } = item;

      const player = playerMap.get(String(_id));

      if (stats.strikeRate !== undefined) {
        stats.strikeRate = Number(
          stats.strikeRate.toFixed(2)
        );
      }

      if (stats.economyRate !== undefined) {
        stats.economyRate = Number(
          stats.economyRate.toFixed(2)
        );
      }

      return {
        rank: index + 1,
        playerId: _id,
        name: player?.name || "Unknown player",
        team: player?.team || null,
        ...stats
      };
    });

  // 9. Return all leaderboards

  return {
    qualificationCriteria: {
      minimumBattingBalls,
      minimumBowlingBalls
    },

    mostRuns: formatLeaderboard(
      leaderboards.mostRuns
    ),

    mostWickets: formatLeaderboard(
      leaderboards.mostWickets
    ),

    bestStrikeRate: formatLeaderboard(
      leaderboards.bestStrikeRate
    ),

    bestEconomy: formatLeaderboard(
      leaderboards.bestEconomy
    )
  };
};

module.exports = {
  getTournamentLeaderboards
};
