
const mongoose = require("mongoose");
const Match = require("../models/Match");
const Tournament = require("../models/Tournament");
const Team = require("../models/Team");
const asyncHandler = require("../utils/asyncHandler");
const Innings = require("../models/Innings");
const Player = require("../models/Player");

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

    if (status !== "SCHEDULED") {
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


const startMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { tossWinner, tossDecision } = req.body || {};

  // 1. Validate request body
  if (!tossWinner || !tossDecision) {
    return res.status(400).json({
      success: false,
      message: "Toss winner and toss decision are required",
    });
  }

  if (
    typeof tossWinner !== "string" ||
    !mongoose.Types.ObjectId.isValid(tossWinner)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid toss winner ID",
    });
  }

  if (!["BAT", "BOWL"].includes(tossDecision)) {
    return res.status(400).json({
      success: false,
      message: "Toss decision must be BAT or BOWL",
    });
  }

  // 2. Start database transaction
  const result = await mongoose.connection.transaction(
    async (session) => {
      // Find match
      const match = await Match.findOne({
        _id: id,
        isDeleted: false,
      }).session(session);

      if (!match) {
        return {
          statusCode: 404,
          body: {
            success: false,
            message: "Match not found",
          },
        };
      }

      // Prevent duplicate start
      if (match.status !== "SCHEDULED") {
        return {
          statusCode: 409,
          body: {
            success: false,
            message: "Only scheduled matches can be started",
          },
        };
      }

      // Verify tournament
      const tournament = await Tournament.findById(
        match.tournament
      ).session(session);

      if (!tournament || tournament.isDeleted) {
        return {
          statusCode: 404,
          body: {
            success: false,
            message: "Tournament not found or inactive",
          },
        };
      }

      if (!["UPCOMING", "LIVE"].includes(tournament.status)) {
        return {
          statusCode: 409,
          body: {
            success: false,
            message: "Tournament is not available for play",
          },
        };
      }

      // Only limited-overs cricket is currently supported
      if (!["T20", "ODI", "Custom"].includes(tournament.format)) {
        return {
          statusCode: 400,
          body: {
            success: false,
            message: "Unsupported tournament format for scoring",
          },
        };
      }

      const oversLimit = tournament.overs;

      if (
        !Number.isInteger(oversLimit) ||
        oversLimit < 1 ||
        (tournament.format === "T20" && oversLimit !== 20) ||
        (tournament.format === "ODI" && oversLimit !== 50)
      ) {
        return {
          statusCode: 400,
          body: {
            success: false,
            message: "Invalid tournament overs configuration",
          },
        };
      }

      // Verify both participating teams
      const teams = await Team.find({
        _id: { $in: [match.teamA, match.teamB] },
        tournament: match.tournament,
        isDeleted: false,
      }).session(session);

      if (teams.length !== 2) {
        return {
          statusCode: 409,
          body: {
            success: false,
            message: "Both participating teams must be active",
          },
        };
      }

      // Verify toss winner
      const winnerId = tossWinner.toLowerCase();
      const teamA = match.teamA.toString();
      const teamB = match.teamB.toString();

      if (![teamA, teamB].includes(winnerId)) {
        return {
          statusCode: 400,
          body: {
            success: false,
            message: "Toss winner must be a participating team",
          },
        };
      }

      // Verify innings does not already exist
      const existingInnings = await Innings.exists({
        match: match._id,
      }).session(session);

      if (existingInnings) {
        return {
          statusCode: 409,
          body: {
            success: false,
            message: "Innings already exists for this match",
          },
        };
      }

      // 3. Calculate batting and bowling teams
      const tossLoser =
        winnerId === teamA ? teamB : teamA;

      const battingTeam =
        tossDecision === "BAT" ? winnerId : tossLoser;

      const bowlingTeam =
        tossDecision === "BAT" ? tossLoser : winnerId;

      // 4. Update match
      match.tossWinner = winnerId;
      match.tossDecision = tossDecision;
      match.startedAt = new Date();
      match.status = "LIVE";

      await match.save({ session });

      // 5. Create first innings
      const innings = new Innings({
        match: match._id,
        battingTeam,
        bowlingTeam,
        inningsNumber: 1,
        oversLimit,
      });

      await innings.save({ session });

      // 6. Update tournament status
      if (tournament.status === "UPCOMING") {
        tournament.status = "LIVE";

        await tournament.save({ session });
      }

      return {
        statusCode: 200,
        body: {
          success: true,
          message: "Match started successfully",
          data: {
            match,
            innings,
          },
        },
      };
    }
  );

  // 7. Respond only after transaction succeeds
  return res.status(result.statusCode).json(result.body);
});


const setPlayingXI = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { teamAPlayers, teamBPlayers } = req.body || {};

  // 1. Validate arrays
  if (
    !Array.isArray(teamAPlayers) ||
    !Array.isArray(teamBPlayers)
  ) {
    return res.status(400).json({
      success: false,
      message: "Both team lineups must be provided as arrays",
    });
  }

  // 2. Validate squad size
  if (teamAPlayers.length !== 11 || teamBPlayers.length !== 11) {
    return res.status(400).json({
      success: false,
      message: "Each team must contain exactly 11 players",
    });
  }

  const allPlayers = [...teamAPlayers, ...teamBPlayers];

  // 3. Validate Player ObjectIds
  const invalidIds = allPlayers.filter(
    (playerId) =>
      typeof playerId !== "string" ||
      !mongoose.Types.ObjectId.isValid(playerId)
  );

  if (invalidIds.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid player IDs found",
      invalidIds,
    });
  }

  // 4. Prevent duplicate players
  const normalizedIds = allPlayers.map(
    (playerId) => playerId.toLowerCase()
  );

  if (new Set(normalizedIds).size !== 22) {
    return res.status(400).json({
      success: false,
      message: "Duplicate players are not allowed",
    });
  }

  // 5. Verify match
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

  if (!["SCHEDULED", "LIVE"].includes(match.status)) {
    return res.status(409).json({
      success: false,
      message: "Lineups cannot be configured for this match",
    });
  }

  // 6. Prevent overwriting existing lineups
  if (
    match.teamAPlayers?.length > 0 ||
    match.teamBPlayers?.length > 0
  ) {
    return res.status(409).json({
      success: false,
      message: "Playing XI has already been configured",
    });
  }

  // 7. Verify all selected players
  const verifiedPlayers = await Player.find({
    isDeleted: false,
    $or: [
      {
        _id: { $in: teamAPlayers },
        team: match.teamA,
      },
      {
        _id: { $in: teamBPlayers },
        team: match.teamB,
      },
    ],
  });

  if (verifiedPlayers.length !== 22) {
    return res.status(400).json({
      success: false,
      message:
        "One or more players are inactive, missing, or belong to the wrong team",
    });
  }

  // 8. Save both lineups atomically
  const updatedMatch = await Match.findOneAndUpdate(
    {
      _id: id,
      isDeleted: false,
      status: { $in: ["SCHEDULED", "LIVE"] },
      "teamAPlayers.0": { $exists: false },
      "teamBPlayers.0": { $exists: false },
    },
    {
      $set: {
        teamAPlayers,
        teamBPlayers,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedMatch) {
    return res.status(409).json({
      success: false,
      message: "Match state or lineup has already changed",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Playing XI configured successfully",
    data: updatedMatch,
  });
});


const abandonMatch = asyncHandler(async (req, res) => {

  const { id } = req.params;
  const { reason } = req.body || {};

  // 1. Validate abandonment reason

  if (
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.trim().length > 200
  ) {
    return res.status(400).json({
      success: false,
      message: "Abandonment reason must contain 1 to 200 characters"
    });
  }

  // 2. Start transaction

  const result = await mongoose.connection.transaction(
    async (session) => {

      const match = await Match.findOne({
        _id: id,
        isDeleted: false
      }).session(session);

      // 3. Verify match

      if (!match) {
        return {
          statusCode: 404,
          body: {
            success: false,
            message: "Match not found"
          }
        };
      }

      // 4. Verify match lifecycle state

      if (
        !["SCHEDULED", "LIVE"].includes(match.status)
      ) {
        return {
          statusCode: 409,
          body: {
            success: false,
            message:
              "Only scheduled or live matches can be abandoned"
          }
        };
      }

      // 5. Mark match abandoned

      match.status = "ABANDONED";

      match.abandonedAt = new Date();

      match.abandonReason = reason.trim();

      match.result = null;

      await match.save({ session });

      // 6. Stop all active innings

      const updatedInnings = await Innings.updateMany(
        {
          match: match._id,
          status: "IN_PROGRESS"
        },
        {
          $set: {
            status: "ABANDONED"
          }
        },
        {
          session
        }
      );

      // 7. Return result

      return {
        statusCode: 200,
        body: {
          success: true,
          message: "Match abandoned successfully",

          data: {
            match,

            inningsAbandoned:
              updatedInnings.modifiedCount
          }
        }
      };
    }
  );

  return res.status(result.statusCode).json(result.body);
});



module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
  startMatch,
  setPlayingXI,
  abandonMatch
};
