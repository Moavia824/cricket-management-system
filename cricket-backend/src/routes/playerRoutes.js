const express = require("express");
const { createPlayer, getAllPlayers, getPlayerById, updatePlayer, deletePlayer } = require("../controllers/playerController");
const validateObjectId = require("../middleware/validateObjectId");

const router = express.Router();

router.get("/", getAllPlayers);
router.post("/", createPlayer);
router.get("/:id", validateObjectId, getPlayerById);
router.put("/:id", validateObjectId, updatePlayer);
router.delete("/:id", validateObjectId, deletePlayer);

module.exports = router;