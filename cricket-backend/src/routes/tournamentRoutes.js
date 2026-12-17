
const express = require("express");

const {
  createTournament,
  getAllTournaments,
  getTournamentById,
  updateTournament,
  deleteTournament,
  completeTournament
} = require("../controllers/tournamentController");

const {
  getLeaderboards,
  getPointsTable
} = require("../controllers/tournamentStatsController");

const validateObjectId = require(
  "../middleware/validateObjectId"
);

const router = express.Router();

router.get("/", getAllTournaments);

router.post("/", createTournament);

router.get(
  "/:id/leaderboards",
  validateObjectId,
  getLeaderboards
);

router.get(
  "/:id/points-table",
  validateObjectId,
  getPointsTable
);

router.get("/:id", validateObjectId, getTournamentById);

router.put("/:id", validateObjectId, updateTournament);

router.delete("/:id", validateObjectId, deleteTournament);

router.post("/:id/complete", validateObjectId, completeTournament);

module.exports = router;
