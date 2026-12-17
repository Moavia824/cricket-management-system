const mongoose = require("mongoose");
const Tournament = require("../models/Tournament");
const asyncHandler = require("../utils/asyncHandler");
const Team = require("../models/Team");
const Match = require("../models/Match");


const createTournament = asyncHandler(async (req, res) => {

  const {
    name,
    format,
    overs,
    startDate,
    endDate
  } = req.body || {};

  const tournament = new Tournament({
    name,
    format,
    overs,
    startDate,
    endDate
  });

  const savedTournament = await tournament.save();

  return res.status(201).json({
    success: true,
    message: "Tournament created successfully",
    data: savedTournament
  });
});

const getAllTournaments = async (req, res) => {
    const tournaments = await Tournament
    .find({isDeleted: false})
    .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tournaments.length,
      data: tournaments,
    });
};

const getTournamentById = async (req, res) => {
    const { id } = req.params;

    const tournament = await Tournament.findById(id);

    if (!tournament || tournament.isDeleted) {
      return res.status(404).json({
        success: false,
        message: `Tournament not found`,
      });
    }
    return res.status(200).json({
      success: true,
      data: tournament,
    });
};

const updateTournament = async (req, res) => {
    const { id } = req.params;

    const tournament = await Tournament.findById(id);
    if (!tournament || tournament.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found",
      });
    }
    if (tournament.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found",
      });
    }

    if (tournament.status === "LIVE" || tournament.status === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "Tournament can no longer be modified",
      });
    }
    const { name, startDate, endDate } = req.body;

    if (name !== undefined) {
      tournament.name = name;
    }

    if (startDate !== undefined) {
      tournament.startDate = startDate;
    }

    if (endDate !== undefined) {
      tournament.endDate = endDate;
    }

    const updatedTournament = await tournament.save();

    return res.status(200).json({
      success: true,
      message: "Tournament updated successfully",
      data: updatedTournament,
    });
};


const deleteTournament = asyncHandler(async (req, res) => {

  const { id } = req.params;

  const tournament = await Tournament.findById(id);

  if (!tournament || tournament.isDeleted) {
    return res.status(404).json({
      success: false,
      message: "Tournament not found"
    });
  }

  // Prevent deletion of live tournament

  if (tournament.status === "LIVE") {
    return res.status(409).json({
      success: false,
      message: "A live tournament cannot be deleted"
    });
  }

  // Check dependencies

  const [existingTeam, existingMatch] =
    await Promise.all([
      Team.exists({
        tournament: id,
        isDeleted: false
      }),

      Match.exists({
        tournament: id,
        isDeleted: false
      })
    ]);

  if (existingTeam || existingMatch) {
    return res.status(409).json({
      success: false,
      message:
        "Tournament cannot be deleted while associated teams or matches exist"
    });
  }

  // Soft delete

  tournament.isDeleted = true;

  await tournament.save();

  return res.status(200).json({
    success: true,
    message: "Tournament deleted successfully"
  });
});


const completeTournament = asyncHandler(
  async (req, res) => {

    const { id } = req.params;

    const result = await mongoose.connection.transaction(
      async (session) => {

        // 1. Verify tournament

        const tournament = await Tournament.findOne({
          _id: id,
          isDeleted: false
        }).session(session);

        if (!tournament) {
          return {
            statusCode: 404,
            body: {
              success: false,
              message: "Tournament not found"
            }
          };
        }

        // 2. Check current tournament status

        if (tournament.status !== "LIVE") {
          return {
            statusCode: 409,
            body: {
              success: false,
              message: "Only live tournaments can be completed"
            }
          };
        }

        // 3. Ensure tournament has matches

        const totalMatches = await Match.countDocuments({
          tournament: id,
          isDeleted: false
        }).session(session);

        if (totalMatches === 0) {
          return {
            statusCode: 409,
            body: {
              success: false,
              message:
                "Tournament must have at least one match"
            }
          };
        }

        // 4. Check for unfinished matches

        const unfinishedMatches =
          await Match.countDocuments({
            tournament: id,
            isDeleted: false,

            status: {
              $nin: ["COMPLETED", "ABANDONED"]
            }
          }).session(session);

        if (unfinishedMatches > 0) {
          return {
            statusCode: 409,
            body: {
              success: false,
              message:
                "Tournament has unfinished matches",

              unfinishedMatches
            }
          };
        }

        // 5. Complete tournament

        tournament.status = "COMPLETED";

        tournament.completedAt = new Date();

        await tournament.save({ session });

        return {
          statusCode: 200,
          body: {
            success: true,
            message: "Tournament completed successfully",

            data: tournament
          }
        };
      }
    );

    return res.status(result.statusCode).json(result.body);
  }
);



module.exports = {
  createTournament,
  getAllTournaments,
  getTournamentById,
  updateTournament,
  deleteTournament,
  completeTournament
};
