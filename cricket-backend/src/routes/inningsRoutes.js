
const express = require("express");
const validateObjectId = require("../middleware/validateObjectId");

const {
  recordDelivery,
  undoLastDelivery,
  getDeliveryHistory,
} = require("../controllers/ballEventController");

const {
  getInningsByMatch,
  getInningsById,
  setupInnings,
  selectBowler,
  selectNextBatsman,
  completeInnings,
} = require("../controllers/inningsController");

const router = express.Router();

// Read APIs
router.get("/match/:id", validateObjectId, getInningsByMatch);
router.get("/:id", validateObjectId, getInningsById);
router.get("/:id/deliveries", validateObjectId, getDeliveryHistory);

// Innings setup and lifecycle
router.post("/:id/setup", validateObjectId, setupInnings);
router.post("/:id/complete", validateObjectId, completeInnings);

// Player selection
router.post("/:id/bowler", validateObjectId, selectBowler);
router.post("/:id/batsman", validateObjectId, selectNextBatsman);

// Delivery operations
router.post("/:id/deliveries", validateObjectId, recordDelivery);
router.post("/:id/undo", validateObjectId, undoLastDelivery);

module.exports = router;
