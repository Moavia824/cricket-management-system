const Team = require("../models/Team");
const Tournament = require("../models/Tournament");
const asyncHandler = require("../utils/asyncHandler");
const Player = require("../models/Player");
const Match = require("../models/Match");

const createTeam = asyncHandler(async (req, res) => {
  const { name, shortName, tournament } = req.body;

  const existingTournament = await Tournament.findById(tournament);

  if (!existingTournament || existingTournament.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Tournament not found"
    });
  }

  const team = new Team({
    name,
    shortName,
    tournament
  });

  const savedTeam = await team.save();

  return res.status(201).json({
    success: true,
    message: "Team created successfully",
    data: savedTeam
  });
});

const getAllTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ isDeleted: false })
    .populate("tournament", "name format")
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    count: teams.length,
    data: teams,
  });
});

const getTeamById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const team = await Team.findById(id)
    .populate("tournament", "name format");

  if (!team || team.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Team not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: team,
  });
});

const updateTeam = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const team = await Team.findById(id);

  if (!team || team.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Team not found",
    });
  }

  const { name, shortName } = req.body;

  if (name !== undefined) {
    team.name = name;
  }

  if (shortName !== undefined) {
    team.shortName = shortName;
  }

  const updatedTeam = await team.save();

  return res.status(200).json({
    success: true,
    message: "Team updated successfully",
    data: updatedTeam,
  });
});


const deleteTeam = asyncHandler(async (req, res) => {

  const { id } = req.params;

  const team = await Team.findById(id);

  if (!team || team.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Team not found"
    });
  }

  // Check players and match references

  const [existingPlayer, existingMatch] =
    await Promise.all([

      Player.exists({
        team: id,
        isDeleted: false
      }),

      Match.exists({
        isDeleted: false,
        $or: [
          { teamA: id },
          { teamB: id }
        ]
      })
    ]);

  if (existingPlayer || existingMatch) {
    return res.status(409).json({
      success: false,
      message:
        "Team cannot be deleted while associated players or matches exist"
    });
  }

  team.isDeleted = true;

  await team.save();

  return res.status(200).json({
    success: true,
    message: "Team deleted successfully"
  });
});


module.exports = {
  createTeam,
  getAllTeams,
  getTeamById,
  updateTeam,
  deleteTeam
};