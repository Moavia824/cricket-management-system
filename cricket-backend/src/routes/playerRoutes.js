
const express = require("express");

const {
  createPlayer,
  getAllPlayers,
  getPlayerById,
  updatePlayer,
  deletePlayer
} = require("../controllers/playerController");

const {
  getPlayerBattingStats,
  getPlayerBowlingStats
} = require("../controllers/playerStatsController");

const validateObjectId = require(
  "../middleware/validateObjectId"
);

const router = express.Router();

router.get("/", getAllPlayers);

router.post("/", createPlayer);

router.get(
  "/:id/batting-stats",
  validateObjectId,
  getPlayerBattingStats
);

router.get(
  "/:id/bowling-stats",
  validateObjectId,
  getPlayerBowlingStats
);

router.get("/:id", validateObjectId, getPlayerById);

router.put("/:id", validateObjectId, updatePlayer);

router.delete("/:id", validateObjectId, deletePlayer);

module.exports = router;
