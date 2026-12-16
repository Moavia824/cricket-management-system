
const mongoose = require("mongoose");
const Match = require("../models/Match");
const Tournament = require("../models/Tournament");
const Team = require("../models/Team");
const asyncHandler = require("../utils/asyncHandler");

// Helper: Validate match date within tournament dates
const isMatchDateWithinTournament = (matchDate, tournament) => {
  const date = new Date(matchDate);

  const startDate = new Date(tournament.startDate);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(tournament.endDate);
  endDate.setUTCHours(23, 59, 59, 999);

  return date >= startDate && date <= endDate;
};

// Helper: Validate date input
const isValidDate = (value) => {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    !Number.isNaN(Date.parse(value))
  );
};

// CREATE MATCH
const createMatch = asyncHandler(async (req, res) => {
  const {
    tournament,
    teamA,
    teamB,
    matchDate,
  } = req.body || {};

  const fields = { tournament, teamA, teamB, matchDate };

  const missingFields = Object.keys(fields).filter(
    (field) =>
      fields[field] === undefined ||
      fields[field] === null ||
      fields[field] === ""
  );

  if (missingFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields",
      missingFields,
    });
  }

  // Validate ObjectIds in request body
  const invalidFields = ["tournament", "teamA", "teamB"].filter(
    (field) =>
      typeof fields[field] !== "string" ||
      !mongoose.Types.ObjectId.isValid(fields[field])
  );

  if (invalidFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid ObjectId format",
      invalidFields,
    });
  }

  // Prevent same team from playing against itself
  if (teamA.toLowerCase() === teamB.toLowerCase()) {
    return res.status(400).json({
      success: false,
      message: "Team A and Team B cannot be the same team",
    });
  }

  if (!isValidDate(matchDate)) {
    return res.status(400).json({
      success: false,
      message: "Invalid match date format",
    });
  }

  // Verify tournament
  const tournamentDoc = await Tournament.findById(tournament);

  if (!tournamentDoc || tournamentDoc.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Tournament not found or inactive",
    });
  }

  // Verify tournament status
  if (!["UPCOMING", "LIVE"].includes(tournamentDoc.status)) {
    return res.status(409).json({
      success: false,
      message: "Matches cannot be scheduled in this tournament",
    });
  }

  // Verify tournament date range
  if (!isMatchDateWithinTournament(matchDate, tournamentDoc)) {
    return res.status(400).json({
      success: false,
      message: "Match date must be within tournament dates",
    });
  }

  // Verify both teams
  const teams = await Team.find({
    _id: { $in: [teamA, teamB] },
    tournament,
    isDeleted: false,
  });

  if (teams.length !== 2) {
    return res.status(404).json({
      success: false,
      message:
        "One or both teams were not found, are inactive, or do not belong to this tournament",
    });
  }

  const savedMatch = await Match.create({
    tournament,
    teamA,
    teamB,
    matchDate,
  });

  return res.status(201).json({
    success: true,
    message: "Match scheduled successfully",
    data: savedMatch,
  });
});

// GET ALL MATCHES
const getAllMatches = asyncHandler(async (req, res) => {
  const matches = await Match.find({ isDeleted: false })
    .populate("tournament", "name")
    .populate("teamA", "name shortName")
    .populate("teamB", "name shortName")
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    count: matches.length,
    data: matches,
  });
});

// GET MATCH BY ID
const getMatchById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const match = await Match.findOne({
    _id: id,
    isDeleted: false,
  })
    .populate("tournament", "name")
    .populate("teamA", "name shortName")
    .populate("teamB", "name shortName");

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: match,
  });
});

// UPDATE MATCH
const updateMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { matchDate, status } = req.body || {};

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

  if (matchDate === undefined && status === undefined) {
    return res.status(400).json({
      success: false,
      message: "No valid update fields provided",
    });
  }

  // Only scheduled matches can be modified
  if (match.status !== "SCHEDULED") {
    return res.status(409).json({
      success: false,
      message: "Only scheduled matches can be modified",
    });
  }

  if (matchDate !== undefined) {
    if (!isValidDate(matchDate)) {
      return res.status(400).json({
        success: false,
        message: "Invalid match date format",
      });
    }

    const tournamentDoc = await Tournament.findById(
      match.tournament
    );

    if (!tournamentDoc || tournamentDoc.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found or inactive",
      });
    }

    if (!["UPCOMING", "LIVE"].includes(tournamentDoc.status)) {
      return res.status(409).json({
        success: false,
        message: "Matches cannot be rescheduled in this tournament",
      });
    }

    if (!isMatchDateWithinTournament(matchDate, tournamentDoc)) {
      return res.status(400).json({
        success: false,
        message: "Match date must be within tournament dates",
      });
    }

    match.matchDate = matchDate;
  }

  // LIVE and COMPLETED will be handled by dedicated
  // match lifecycle APIs
  if (status !== undefined) {
    const allowedStatus = [
      "SCHEDULED",
      "LIVE",
      "COMPLETED",
      "ABANDONED",
    ];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid match status",
      });
    }

    if (!["SCHEDULED", "ABANDONED"].includes(status)) {
      return res.status(409).json({
        success: false,
        message: "Status change requires a match lifecycle operation",
      });
    }

    match.status = status;
  }

  const updatedMatch = await match.save();

  return res.status(200).json({
    success: true,
    message: "Match updated successfully",
    data: updatedMatch,
  });
});

// DELETE MATCH
const deleteMatch = asyncHandler(async (req, res) => {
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

  if (["LIVE", "COMPLETED"].includes(match.status)) {
    return res.status(409).json({
      success: false,
      message: "Live or completed matches cannot be deleted",
    });
  }

  match.isDeleted = true;

  await match.save();

  return res.status(200).json({
    success: true,
    message: "Match deleted successfully",
  });
});

module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
};
