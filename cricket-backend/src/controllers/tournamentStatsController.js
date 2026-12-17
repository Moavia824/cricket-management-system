
const Tournament = require("../models/Tournament");

const asyncHandler = require("../utils/asyncHandler");

const {
  getTournamentLeaderboards
} = require("../services/tournamentStatsService");

const {
  getTournamentPointsTable
} = require("../services/pointsTableService");

const getLeaderboards = asyncHandler(
  async (req, res) => {

    const { id } = req.params;

    const rawLimit = req.query.limit ?? "10";

    const limit = Number(rawLimit);

    // 1. Validate limit

    if (
      typeof rawLimit !== "string" ||
      !/^[0-9]+$/.test(rawLimit) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Limit must be an integer between 1 and 50"
      });
    }

    // 2. Verify tournament

    const tournament = await Tournament.findOne({
      _id: id,
      isDeleted: false
    })
      .select("name format status")
      .lean();

    if (!tournament) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found"
      });
    }

    // 3. Calculate leaderboards

    const leaderboards =
      await getTournamentLeaderboards(id, limit);

    // 4. Send response

    return res.status(200).json({
      success: true,
      data: {
        tournament,
        ...leaderboards
      }
    });
  }
);


const getPointsTable = asyncHandler(
  async (req, res) => {

    const { id } = req.params;

    // 1. Verify tournament

    const tournament = await Tournament.findOne({
      _id: id,
      isDeleted: false
    })
      .select("name format status")
      .lean();

    if (!tournament) {
      return res.status(404).json({
        success: false,
        message: "Tournament not found"
      });
    }

    // 2. Calculate points table

    const pointsTable =
      await getTournamentPointsTable(id);

    // 3. Return response

    return res.status(200).json({
      success: true,

      data: {
        tournament,

        count: pointsTable.length,

        pointsTable
      }
    });
  }
);


module.exports = {
  getLeaderboards,
  getPointsTable,
};
