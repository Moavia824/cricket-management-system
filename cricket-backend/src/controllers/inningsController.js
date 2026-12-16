
const Innings = require("../models/Innings");
const Match = require("../models/Match");
const asyncHandler = require("../utils/asyncHandler");

// Convert legal balls into scoreboard overs
const formatInnings = (innings) => {
  const overs = Math.floor(innings.legalBalls / 6);
  const balls = innings.legalBalls % 6;

  return {
    ...innings,
    overs: `${overs}.${balls}`,
    remainingBalls: Math.max(
      0,
      innings.oversLimit * 6 - innings.legalBalls
    ),
  };
};

// GET ALL INNINGS OF A MATCH
const getInningsByMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const match = await Match.findOne({
    _id: id,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  const innings = await Innings.find({
    match: id,
  })
    .populate("battingTeam", "name shortName")
    .populate("bowlingTeam", "name shortName")
    .sort({ inningsNumber: 1 })
    .lean();

  return res.status(200).json({
    success: true,
    count: innings.length,
    data: innings.map(formatInnings),
  });
});

// GET SPECIFIC INNINGS
const getInningsById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const innings = await Innings.findById(id)
    .populate("battingTeam", "name shortName")
    .populate("bowlingTeam", "name shortName")
    .lean();

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  const match = await Match.findOne({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: formatInnings(innings),
  });
});

module.exports = {
  getInningsByMatch,
  getInningsById,
};
