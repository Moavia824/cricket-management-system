const express = require("express");
const { createTeam, getAllTeams, getTeamById, updateTeam, deleteTeam } = require("../controllers/teamController");
const validateObjectId = require("../middleware/validateObjectId");

const router = express.Router();

router.get("/", getAllTeams);
router.post("/", createTeam);
router.get("/:id", validateObjectId, getTeamById);
router.put("/:id", validateObjectId, updateTeam);
router.delete("/:id", validateObjectId, deleteTeam);



module.exports = router;