const express = require("express");
const validateObjectId = require("../middleware/validateObjectId");

const {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
} = require("../controllers/matchController");

const router = express.Router();

router.get("/", getAllMatches);
router.post("/", createMatch);

router.get("/:id", validateObjectId, getMatchById);
router.put("/:id", validateObjectId, updateMatch);
router.delete("/:id", validateObjectId, deleteMatch);

module.exports = router;