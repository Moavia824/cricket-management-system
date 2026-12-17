const Player = require("../models/Player");
const Team = require("../models/Team");
const asyncHandler = require("../utils/asyncHandler");
const Match = require("../models/Match");

const createPlayer = asyncHandler(async (req, res) => {
  const { name, role, team } = req.body;

  const existingTeam = await Team.findById(team);

  if (!existingTeam || existingTeam.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Team not found",
    });
  }

  const player = new Player({
    name,
    role,
    team,
  });

  const savedPlayer = await player.save();

  return res.status(201).json({
    success: true,
    message: "Player created successfully",
    data: savedPlayer,
  });
});

const getAllPlayers = asyncHandler(async (req, res) => {
  const players = await Player.find({ isDeleted: false })
    .populate({
      path: "team",
      select: "name shortName",
      populate: {
        path: "tournament",
        select: "name format",
      },
    })
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    count: players.length,
    data: players,
  });
});

const getPlayerById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const player = await Player.findById(id)
    .populate({
      path: "team",
      select: "name shortName",
      populate: {
        path: "tournament",
        select: "name format",
      },
    });

  if (!player || player.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Player not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: player,
  });
});

const updatePlayer = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const player = await Player.findById(id);

  if (!player || player.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Player not found",
    });
  }

  const { name, role } = req.body;

  if (name !== undefined) {
    player.name = name;
  }

  if (role !== undefined) {
    player.role = role;
  }

  const updatedPlayer = await player.save();

  return res.status(200).json({
    success: true,
    message: "Player updated successfully",
    data: updatedPlayer,
  });
});


const deletePlayer = asyncHandler(async (req, res) => {

  const { id } = req.params;

  const player = await Player.findById(id);

  if (!player || player.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Player not found"
    });
  }

  // Prevent deletion of registered match participants

  const existingMatch = await Match.exists({
    isDeleted: false,

    $or: [
      { teamAPlayers: id },
      { teamBPlayers: id }
    ]
  });

  if (existingMatch) {
    return res.status(409).json({
      success: false,
      message:
        "Player cannot be deleted because they are part of a match lineup"
    });
  }

  player.isDeleted = true;

  await player.save();

  return res.status(200).json({
    success: true,
    message: "Player deleted successfully"
  });
});


module.exports = {
  createPlayer,
  getAllPlayers,
  getPlayerById,
  updatePlayer,
  deletePlayer
};