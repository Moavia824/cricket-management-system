
const Player = require("../models/Player");

const asyncHandler = require("../utils/asyncHandler");

const {
  getBattingStats,
  getBowlingStats,
} = require("../services/playerStatsService");


const getPlayerBattingStats = asyncHandler(
  async (req, res) => {

    const { id } = req.params;

    // 1. Find active player

    const player = await Player.findOne({
      _id: id,
      isDeleted: false
    })
      .select("name role team")
      .lean();

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found"
      });
    }

    // 2. Generate batting statistics

    const battingStats = await getBattingStats(player);

    // 3. Return structured response

    return res.status(200).json({
      success: true,
      data: {
        player,
        batting: battingStats
      }
    });
  }
);


const getPlayerBowlingStats = asyncHandler(
  async (req, res) => {

    const { id } = req.params;

    // 1. Verify player

    const player = await Player.findOne({
      _id: id,
      isDeleted: false
    })
      .select("name role team")
      .lean();

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found"
      });
    }

    // 2. Generate bowling statistics

    const bowlingStats = await getBowlingStats(player);

    // 3. Return response

    return res.status(200).json({
      success: true,
      data: {
        player,
        bowling: bowlingStats
      }
    });
  }
);


module.exports = {
  getPlayerBattingStats,
  getPlayerBowlingStats,
};
