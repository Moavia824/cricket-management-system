
const express = require("express");

const validateObjectId = require(
  "../middleware/validateObjectId"
);

const {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
  startMatch,
  setPlayingXI,
  abandonMatch,
} = require("../controllers/matchController");

const {
  getMatchScorecard
} = require("../controllers/scorecardController");

const router = express.Router();

router.get("/", getAllMatches);
router.post("/", createMatch);

router.get(
  "/:id/scorecard",
  validateObjectId,
  getMatchScorecard
);

router.post("/:id/start", validateObjectId, startMatch);

router.post(
  "/:id/abandon",
  validateObjectId,
  abandonMatch
);

router.put("/:id/lineup", validateObjectId, setPlayingXI);

router.get("/:id", validateObjectId, getMatchById);

router.put("/:id", validateObjectId, updateMatch);

router.delete("/:id", validateObjectId, deleteMatch);

module.exports = router;
