const express = require("express");
const validateObjectId = require("../middleware/validateObjectId");

const {
  getInningsByMatch,
  getInningsById,
} = require("../controllers/inningsController");

const router = express.Router();

router.get("/match/:id", validateObjectId, getInningsByMatch);
router.get("/:id", validateObjectId, getInningsById);

module.exports = router;