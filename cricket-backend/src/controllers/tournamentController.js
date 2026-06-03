const mongoose = require("mongoose");
const Tournament = require("../models/Tournament");
const asyncHandler = require("../utils/asyncHandler");

const createTournament = async (req, res) => {
  try {
    const { name, format, overs, startDate, endDate } = req.body;

    const tournament = new Tournament({
      name,
      format,
      overs,
      startDate,
      endDate,
    });

    const savedTournament = await tournament.save();

    return res.status(201).json({
      success: true,
      message: "Tournament created successfully",
      data: savedTournament,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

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

const deleteTournament = async (req, res) => {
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

    tournament.isDeleted = true;
    await tournament.save();

    return res.status(200).json({
      success: true,
      message: "Tournament deleted successfully",
    });
};

module.exports = {
  createTournament,
  getAllTournaments,
  getTournamentById,
  updateTournament,
  deleteTournament,
};
