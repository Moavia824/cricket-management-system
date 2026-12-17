const mongoose = require("mongoose");
const Match = require("../models/Match");
const Innings = require("../models/Innings");
const BallEvent = require("../models/BallEvent");

const getBattingStats = async (player) => {

  const playerId = new mongoose.Types.ObjectId(
    String(player._id)
  );

  const teamId = new mongoose.Types.ObjectId(
    String(player.team)
  );

  const [result] = await Match.aggregate([

    // 1. Find completed matches involving the player

    {
      $match: {
        status: "COMPLETED",
        isDeleted: false,

        "result.type": {
          $in: ["WIN", "TIE"]
        },

        $or: [
          {
            teamA: teamId,
            teamAPlayers: playerId
          },
          {
            teamB: teamId,
            teamBPlayers: playerId
          }
        ]
      }
    },

    // 2. Calculate participation and batting separately

    {
      $facet: {

        participation: [
          {
            $count: "matchesPlayed"
          }
        ],

        batting: [

          // 3. Find player's batting innings

          {
            $lookup: {
              from: Innings.collection.name,

              let: {
                matchId: "$_id"
              },

              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $eq: ["$match", "$$matchId"]
                        },
                        {
                          $eq: ["$battingTeam", teamId]
                        },
                        {
                          $eq: ["$status", "COMPLETED"]
                        }
                      ]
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

          // 4. Fetch and aggregate relevant deliveries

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
                      $and: [
                        {
                          $eq: [
                            "$innings",
                            "$$inningsId"
                          ]
                        },
                        {
                          $or: [
                            {
                              $eq: ["$striker", playerId]
                            },
                            {
                              $eq: ["$nonStriker", playerId]
                            },
                            {
                              $eq: [
                                "$wicket.playerOut",
                                playerId
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  }
                },

                // 5. Calculate individual innings stats

                {
                  $group: {
                    _id: null,

                    runs: {
                      $sum: {
                        $cond: [
                          { $eq: ["$striker", playerId] },
                          "$runsOffBat",
                          0
                        ]
                      }
                    },

                    balls: {
                      $sum: {
                        $cond: [
                          {
                            $and: [
                              {
                                $eq: [
                                  "$striker",
                                  playerId
                                ]
                              },
                              {
                                $eq: [
                                  "$extras.wides",
                                  0
                                ]
                              }
                            ]
                          },
                          1,
                          0
                        ]
                      }
                    },

                    fours: {
                      $sum: {
                        $cond: [
                          {
                            $and: [
                              {
                                $eq: [
                                  "$striker",
                                  playerId
                                ]
                              },
                              {
                                $eq: ["$boundary", 4]
                              }
                            ]
                          },
                          1,
                          0
                        ]
                      }
                    },

                    sixes: {
                      $sum: {
                        $cond: [
                          {
                            $and: [
                              {
                                $eq: [
                                  "$striker",
                                  playerId
                                ]
                              },
                              {
                                $eq: ["$boundary", 6]
                              }
                            ]
                          },
                          1,
                          0
                        ]
                      }
                    },

                    dismissals: {
                      $sum: {
                        $cond: [
                          {
                            $eq: [
                              "$wicket.playerOut",
                              playerId
                            ]
                          },
                          1,
                          0
                        ]
                      }
                    }
                  }
                }
              ],

              as: "performance"
            }
          },

          // 6. Count only innings in which player batted

          {
            $match: {
              $or: [
                {
                  "performance.0": {
                    $exists: true
                  }
                },
                {
                  "innings.currentStriker": playerId
                },
                {
                  "innings.currentNonStriker": playerId
                }
              ]
            }
          },

          // 7. Normalize empty performance

          {
            $unwind: {
              path: "$performance",
              preserveNullAndEmptyArrays: true
            }
          },

          {
            $project: {
              runs: {
                $ifNull: ["$performance.runs", 0]
              },
              balls: {
                $ifNull: ["$performance.balls", 0]
              },
              fours: {
                $ifNull: ["$performance.fours", 0]
              },
              sixes: {
                $ifNull: ["$performance.sixes", 0]
              },
              dismissals: {
                $ifNull: ["$performance.dismissals", 0]
              }
            }
          },

          // 8. Combine all batting innings

          {
            $group: {
              _id: null,

              inningsPlayed: { $sum: 1 },
              totalRuns: { $sum: "$runs" },
              ballsFaced: { $sum: "$balls" },
              fours: { $sum: "$fours" },
              sixes: { $sum: "$sixes" },
              dismissals: { $sum: "$dismissals" },
              highestScore: { $max: "$runs" },

              fifties: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gte: ["$runs", 50] },
                        { $lt: ["$runs", 100] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              },

              hundreds: {
                $sum: {
                  $cond: [
                    { $gte: ["$runs", 100] },
                    1,
                    0
                  ]
                }
              },

              ducks: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$runs", 0] },
                        { $gt: ["$dismissals", 0] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ]
      }
    }
  ]);

  // 9. Default statistics for players without innings

  const matchesPlayed =
    result?.participation[0]?.matchesPlayed ?? 0;

  const stats = result?.batting[0] || {
    inningsPlayed: 0,
    totalRuns: 0,
    ballsFaced: 0,
    fours: 0,
    sixes: 0,
    dismissals: 0,
    highestScore: null,
    fifties: 0,
    hundreds: 0,
    ducks: 0
  };

  // 10. Calculate derived statistics

  return {
    matchesPlayed,

    inningsPlayed: stats.inningsPlayed,

    notOuts:
      stats.inningsPlayed - stats.dismissals,

    dismissals: stats.dismissals,

    totalRuns: stats.totalRuns,

    ballsFaced: stats.ballsFaced,

    battingAverage: stats.dismissals > 0
      ? Number(
          (stats.totalRuns / stats.dismissals).toFixed(2)
        )
      : null,

    strikeRate: stats.ballsFaced > 0
      ? Number(
          (
            stats.totalRuns * 100 / stats.ballsFaced
          ).toFixed(2)
        )
      : null,

    highestScore: stats.highestScore,

    fours: stats.fours,
    sixes: stats.sixes,
    fifties: stats.fifties,
    hundreds: stats.hundreds,
    ducks: stats.ducks
  };
};


const getBowlingStats = async (player) => {

  const playerId = new mongoose.Types.ObjectId(
    String(player._id)
  );

  const teamId = new mongoose.Types.ObjectId(
    String(player.team)
  );

  const creditedWickets = [
    "BOWLED",
    "CAUGHT",
    "LBW",
    "STUMPED",
    "HIT_WICKET"
  ];

  const [result] = await Match.aggregate([

    // 1. Find completed matches involving player

    {
      $match: {
        status: "COMPLETED",
        isDeleted: false,

        "result.type": {
          $in: ["WIN", "TIE"]
        },

        $or: [
          {
            teamA: teamId,
            teamAPlayers: playerId
          },
          {
            teamB: teamId,
            teamBPlayers: playerId
          }
        ]
      }
    },

    // 2. Separate participation and bowling statistics

    {
      $facet: {

        participation: [
          {
            $count: "matchesPlayed"
          }
        ],

        bowling: [

          // 3. Find player's bowling innings

          {
            $lookup: {
              from: Innings.collection.name,

              let: {
                matchId: "$_id"
              },

              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {
                          $eq: ["$match", "$$matchId"]
                        },
                        {
                          $eq: ["$bowlingTeam", teamId]
                        },
                        {
                          $eq: ["$status", "COMPLETED"]
                        }
                      ]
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

          // 4. Fetch active deliveries bowled by player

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
                    bowler: playerId,

                    $expr: {
                      $eq: [
                        "$innings",
                        "$$inningsId"
                      ]
                    }
                  }
                },

                // 5. Group deliveries by over

                {
                  $group: {
                    _id: {
                      $floor: {
                        $divide: [
                          "$legalBallsBefore",
                          6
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
                    },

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

                    wides: {
                      $sum: "$extras.wides"
                    },

                    noBalls: {
                      $sum: "$extras.noBalls"
                    }
                  }
                },

                // 6. Combine overs into innings performance

                {
                  $group: {
                    _id: null,

                    legalBalls: {
                      $sum: "$legalBalls"
                    },

                    runsConceded: {
                      $sum: "$runsConceded"
                    },

                    wickets: {
                      $sum: "$wickets"
                    },

                    wides: {
                      $sum: "$wides"
                    },

                    noBalls: {
                      $sum: "$noBalls"
                    },

                    maidens: {
                      $sum: {
                        $cond: [
                          {
                            $and: [
                              {
                                $eq: [
                                  "$legalBalls",
                                  6
                                ]
                              },
                              {
                                $eq: [
                                  "$runsConceded",
                                  0
                                ]
                              }
                            ]
                          },
                          1,
                          0
                        ]
                      }
                    }
                  }
                }
              ],

              as: "performance"
            }
          },

          // 7. Exclude innings where player did not bowl

          {
            $unwind: "$performance"
          },

          // 8. Sort for best bowling figures

          {
            $sort: {
              "performance.wickets": -1,
              "performance.runsConceded": 1,
              _id: 1
            }
          },

          // 9. Combine all bowling innings

          {
            $group: {
              _id: null,

              inningsBowled: {
                $sum: 1
              },

              legalBalls: {
                $sum: "$performance.legalBalls"
              },

              totalWickets: {
                $sum: "$performance.wickets"
              },

              runsConceded: {
                $sum: "$performance.runsConceded"
              },

              maidens: {
                $sum: "$performance.maidens"
              },

              wides: {
                $sum: "$performance.wides"
              },

              noBalls: {
                $sum: "$performance.noBalls"
              },

              bestBowling: {
                $first: {
                  wickets: "$performance.wickets",
                  runs: "$performance.runsConceded"
                }
              },

              fiveWicketHauls: {
                $sum: {
                  $cond: [
                    {
                      $gte: [
                        "$performance.wickets",
                        5
                      ]
                    },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ]
      }
    }
  ]);

  // 10. Handle empty statistics

  const matchesPlayed =
    result?.participation[0]?.matchesPlayed ?? 0;

  const stats = result?.bowling[0] || {
    inningsBowled: 0,
    legalBalls: 0,
    totalWickets: 0,
    runsConceded: 0,
    maidens: 0,
    wides: 0,
    noBalls: 0,
    bestBowling: null,
    fiveWicketHauls: 0
  };

  const round = (value) =>
    Number(value.toFixed(2));

  // 11. Generate final statistics

  return {
    matchesPlayed,

    inningsBowled: stats.inningsBowled,

    legalBalls: stats.legalBalls,

    oversBowled:
      `${Math.floor(stats.legalBalls / 6)}.${stats.legalBalls % 6}`,

    totalWickets: stats.totalWickets,

    runsConceded: stats.runsConceded,

    maidens: stats.maidens,

    wides: stats.wides,

    noBalls: stats.noBalls,

    bowlingAverage: stats.totalWickets > 0
      ? round(
          stats.runsConceded / stats.totalWickets
        )
      : null,

    economyRate: stats.legalBalls > 0
      ? round(
          stats.runsConceded * 6 / stats.legalBalls
        )
      : null,

    bowlingStrikeRate: stats.totalWickets > 0
      ? round(
          stats.legalBalls / stats.totalWickets
        )
      : null,

    bestBowling: stats.bestBowling
      ? `${stats.bestBowling.wickets}/${stats.bestBowling.runs}`
      : null,

    fiveWicketHauls: stats.fiveWicketHauls
  };
};


module.exports = {
  getBattingStats,
  getBowlingStats
};
