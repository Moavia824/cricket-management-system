const mongoose = require("mongoose");
const BallEvent = require("../models/BallEvent");
const Innings = require("../models/Innings");
const Match = require("../models/Match");
const Player = require("../models/Player");
const asyncHandler = require("../utils/asyncHandler");

// Standard transaction error response
const failure = (statusCode, message) => ({
  statusCode,
  body: {
    success: false,
    message,
  },
});

const recordDelivery = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const {
    clientEventId,
    runsOffBat = 0,
    boundary = 0,
    extras = {},
    wicket = null,
  } = req.body || {};

  // 1. Validate request
  if (
    typeof clientEventId !== "string" ||
    !clientEventId.trim() ||
    clientEventId.trim().length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid clientEventId is required",
    });
  }

  if (!Number.isInteger(runsOffBat) || runsOffBat < 0 || runsOffBat > 6) {
    return res.status(400).json({
      success: false,
      message: "Invalid runs off bat",
    });
  }

  if (
    ![0, 4, 6].includes(boundary) ||
    (boundary !== 0 && boundary !== runsOffBat)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid boundary",
    });
  }

  let normalizedWicket = null;

  if (wicket !== null) {
    const supportedKinds = ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"];

    if (
      typeof wicket !== "object" ||
      Array.isArray(wicket) ||
      !supportedKinds.includes(wicket.kind)
    ) {
      return res.status(400).json({
        success: false,
        message: "Unsupported wicket type",
      });
    }

    if (
      typeof wicket.playerOut !== "string" ||
      !mongoose.Types.ObjectId.isValid(wicket.playerOut)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid dismissed player ID",
      });
    }

    const fielder = wicket.fielder ?? null;

    if (
      fielder !== null &&
      (typeof fielder !== "string" || !mongoose.Types.ObjectId.isValid(fielder))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid fielder ID",
      });
    }

    const requiresFielder = ["CAUGHT", "STUMPED"].includes(wicket.kind);

    if ((requiresFielder && !fielder) || (!requiresFielder && fielder)) {
      return res.status(400).json({
        success: false,
        message: "Invalid fielder details for this wicket type",
      });
    }

    normalizedWicket = {
      kind: wicket.kind,
      playerOut: wicket.playerOut.toLowerCase(),
      fielder: fielder?.toLowerCase() ?? null,
    };
  }

  // 2. Validate extras
  if (!extras || typeof extras !== "object" || Array.isArray(extras)) {
    return res.status(400).json({
      success: false,
      message: "Invalid extras object",
    });
  }

  const allowedExtras = ["wides", "noBalls", "byes", "legByes"];

  if (Object.keys(extras).some((key) => !allowedExtras.includes(key))) {
    return res.status(400).json({
      success: false,
      message: "Unsupported extras type",
    });
  }

  const { wides = 0, noBalls = 0, byes = 0, legByes = 0 } = extras;

  const extraValues = [wides, noBalls, byes, legByes];

  if (
    extraValues.some(
      (value) => !Number.isInteger(value) || value < 0 || value > 6,
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid extra runs",
    });
  }

  // Simplified extras rules for current MVP
  if (
    wides > 1 ||
    noBalls > 1 ||
    extraValues.filter((value) => value > 0).length > 1 ||
    ((wides || byes || legByes) && runsOffBat > 0)
  ) {
    return res.status(400).json({
      success: false,
      message: "Unsupported delivery combination",
    });
  }

  const totalExtras = wides + noBalls + byes + legByes;

  const deliveryRuns = runsOffBat + totalExtras;

  const isLegalDelivery = wides === 0 && noBalls === 0;
  if (normalizedWicket && (!isLegalDelivery || deliveryRuns !== 0)) {
    return res.status(400).json({
      success: false,
      message: "Current wicket types require a zero-run legal delivery",
    });
  }

  const runsCompleted = (boundary === 0 ? runsOffBat : 0) + byes + legByes;

  // Ensure indexes are initialized
  await BallEvent.init();

  // 3. Start database transaction
  const result = await mongoose.connection.transaction(async (session) => {
    const innings = await Innings.findById(id).session(session);

    if (!innings) {
      return failure(404, "Innings not found");
    }

    // 4. Idempotency check
    const existingEvent = await BallEvent.findOne({
      innings: id,
      clientEventId: clientEventId.trim(),
    }).session(session);

    if (existingEvent) {
      const sameWicket =
        (existingEvent.wicket?.kind ?? null) ===
          (normalizedWicket?.kind ?? null) &&
        (existingEvent.wicket?.playerOut?.toString() ?? null) ===
          (normalizedWicket?.playerOut ?? null) &&
        (existingEvent.wicket?.fielder?.toString() ?? null) ===
          (normalizedWicket?.fielder ?? null);

      const samePayload =
        existingEvent.runsOffBat === runsOffBat &&
        existingEvent.boundary === boundary &&
        existingEvent.extras.wides === wides &&
        existingEvent.extras.noBalls === noBalls &&
        existingEvent.extras.byes === byes &&
        existingEvent.extras.legByes === legByes &&
        sameWicket;

      if (!samePayload || existingEvent.isUndone) {
        return failure(409, "Event ID has already been used");
      }

      return {
        statusCode: 200,
        body: {
          success: true,
          message: "Delivery already recorded",
          data: {
            ballEvent: existingEvent,
            innings,
          },
        },
      };
    }

    // 5. Verify innings and match state
    if (innings.status !== "IN_PROGRESS") {
      return failure(409, "Innings is not in progress");
    }

    const match = await Match.findOne({
      _id: innings.match,
      isDeleted: false,
    }).session(session);

    if (!match) {
      return failure(404, "Match not found");
    }

    if (match.status !== "LIVE") {
      return failure(409, "Match must be live");
    }

    if (
      innings.legalBalls >= innings.oversLimit * 6 ||
      innings.wickets >= 10 ||
      (innings.target !== null && innings.totalRuns >= innings.target)
    ) {
      return failure(409, "Innings scoring limit reached");
    }

    // 6. Verify active players
    if (
      !innings.currentStriker ||
      !innings.currentNonStriker ||
      !innings.currentBowler
    ) {
      return failure(409, "Select active batsmen and bowler first");
    }

    const activePlayers = await Player.find({
      isDeleted: false,
      $or: [
        {
          _id: {
            $in: [innings.currentStriker, innings.currentNonStriker],
          },
          team: innings.battingTeam,
        },
        {
          _id: innings.currentBowler,
          team: innings.bowlingTeam,
        },
      ],
    }).session(session);

    if (activePlayers.length !== 3) {
      return failure(409, "Invalid or inactive players");
    }

    if (normalizedWicket) {
      const strikerId = innings.currentStriker.toString();

      if (normalizedWicket.playerOut !== strikerId) {
        return failure(
          400,
          "Only the current striker can be dismissed by this wicket type",
        );
      }

      const alreadyDismissed = innings.dismissedPlayers.some(
        (playerId) => playerId.toString() === normalizedWicket.playerOut,
      );

      if (alreadyDismissed) {
        return failure(409, "Player is already dismissed");
      }

      if (normalizedWicket.fielder) {
        const bowlingPlayers = (
          innings.bowlingTeam.equals(match.teamA)
            ? match.teamAPlayers
            : match.teamBPlayers
        ).map((playerId) => playerId.toString());

        if (!bowlingPlayers.includes(normalizedWicket.fielder)) {
          return failure(400, "Fielder must belong to the bowling Playing XI");
        }

        const activeFielder = await Player.exists({
          _id: normalizedWicket.fielder,
          team: innings.bowlingTeam,
          isDeleted: false,
        }).session(session);

        if (!activeFielder) {
          return failure(400, "Invalid or inactive fielder");
        }
      }
    }

    // 7. Prepare BallEvent
    const ballEvent = new BallEvent({
      innings: innings._id,
      sequence: innings.nextDeliverySequence,
      clientEventId: clientEventId.trim(),
      legalBallsBefore: innings.legalBalls,

      striker: innings.currentStriker,
      nonStriker: innings.currentNonStriker,
      bowler: innings.currentBowler,

      runsOffBat,
      runsCompleted,
      boundary,

      extras: {
        wides,
        noBalls,
        byes,
        legByes,
      },

      isLegalDelivery,
      wicket: normalizedWicket,
    });

    // 8. Update innings score
    innings.totalRuns += deliveryRuns;
    innings.extras += totalExtras;

    if (isLegalDelivery) {
      innings.legalBalls += 1;
    }

    innings.nextDeliverySequence += 1;
    if (normalizedWicket) {
      innings.wickets += 1;

      innings.dismissedPlayers.push(normalizedWicket.playerOut);

      innings.currentStriker = null;
    }

    // 9. Strike rotation
    if (runsCompleted % 2 !== 0) {
      [innings.currentStriker, innings.currentNonStriker] = [
        innings.currentNonStriker,
        innings.currentStriker,
      ];
    }

    // 10. Check over completion
    const overCompleted = isLegalDelivery && innings.legalBalls % 6 === 0;

    if (overCompleted) {
      [innings.currentStriker, innings.currentNonStriker] = [
        innings.currentNonStriker,
        innings.currentStriker,
      ];

      // Require selection of next over's bowler
      innings.currentBowler = null;
    }

    // 11. Persist both documents in one transaction
    await innings.save({ session });
    await ballEvent.save({ session });

    // 12. Return updated score
    return {
      statusCode: 201,
      body: {
        success: true,
        message: "Delivery recorded successfully",
        data: {
          ballEvent,
          innings,
          overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
          remainingBalls: Math.max(
            0,
            innings.oversLimit * 6 - innings.legalBalls,
          ),
          overCompleted,
          readyToComplete:
            innings.legalBalls >= innings.oversLimit * 6 ||
            innings.wickets >= 10 ||
            (innings.target !== null && innings.totalRuns >= innings.target),
        },
      },
    };
  });

  return res.status(result.statusCode).json(result.body);
});

// UNDO LAST DELIVERY
const undoLastDelivery = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { clientEventId } = req.body || {};

  if (typeof clientEventId !== "string" || !clientEventId.trim()) {
    return res.status(400).json({
      success: false,
      message: "clientEventId is required",
    });
  }

  const result = await mongoose.connection.transaction(async (session) => {
    // 1. Verify innings
    const innings = await Innings.findById(id).session(session);

    if (!innings) {
      return failure(404, "Innings not found");
    }

    // 2. Find requested delivery
    const ballEvent = await BallEvent.findOne({
      innings: id,
      clientEventId: clientEventId.trim(),
    }).session(session);

    if (!ballEvent) {
      return failure(404, "Delivery not found");
    }

    // 3. Prevent repeated undo
    if (ballEvent.isUndone) {
      return {
        statusCode: 200,
        body: {
          success: true,
          message: "Delivery already undone",
          data: {
            ballEvent,
            innings,
          },
        },
      };
    }

    if (innings.status !== "IN_PROGRESS") {
      return failure(409, "Innings is not in progress");
    }

    const match = await Match.findOne({
      _id: innings.match,
      isDeleted: false,
    }).session(session);

    if (!match) {
      return failure(404, "Match not found");
    }

    if (match.status !== "LIVE") {
      return failure(409, "Match must be live");
    }

    // 4. Find latest active delivery
    const lastDelivery = await BallEvent.findOne({
      innings: id,
      isUndone: false,
    })
      .sort({ sequence: -1 })
      .session(session);

    if (!lastDelivery || !lastDelivery._id.equals(ballEvent._id)) {
      return failure(409, "Only the latest active delivery can be undone");
    }

    // 5. Calculate delivery contribution
    const extraRuns =
      ballEvent.extras.wides +
      ballEvent.extras.noBalls +
      ballEvent.extras.byes +
      ballEvent.extras.legByes;

    const deliveryRuns = ballEvent.runsOffBat + extraRuns;

    const legalBallCount = ballEvent.isLegalDelivery ? 1 : 0;

    const wicketCount = ballEvent.wicket ? 1 : 0;

    // 6. Verify score consistency
    if (
      innings.totalRuns < deliveryRuns ||
      innings.extras < extraRuns ||
      innings.wickets < wicketCount ||
      innings.legalBalls !== ballEvent.legalBallsBefore + legalBallCount
    ) {
      return failure(409, "Innings score is inconsistent");
    }

    // 7. Reverse score contribution
    innings.totalRuns -= deliveryRuns;
    innings.extras -= extraRuns;
    innings.legalBalls -= legalBallCount;
    innings.wickets -= wicketCount;

    // 8. Restore dismissed batsman
    if (ballEvent.wicket) {
      innings.dismissedPlayers = innings.dismissedPlayers.filter(
        (playerId) => !playerId.equals(ballEvent.wicket.playerOut),
      );
    }

    // 9. Restore previous active players
    innings.currentStriker = ballEvent.striker;
    innings.currentNonStriker = ballEvent.nonStriker;
    innings.currentBowler = ballEvent.bowler;

    // 10. Preserve delivery history
    ballEvent.isUndone = true;
    ballEvent.undoneAt = new Date();

    // Do not decrement nextDeliverySequence

    // 11. Save both documents atomically
    await innings.save({ session });
    await ballEvent.save({ session });

    return {
      statusCode: 200,
      body: {
        success: true,
        message: "Delivery undone successfully",
        data: {
          ballEvent,
          innings,
          overs: `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`,
          remainingBalls: Math.max(
            0,
            innings.oversLimit * 6 - innings.legalBalls,
          ),
        },
      },
    };
  });

  return res.status(result.statusCode).json(result.body);
});

const getDeliveryHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const {
    limit = "50",
    afterSequence = "0",
    includeUndone = "false",
  } = req.query;

  // 1. Validate pagination parameters
  const pageSize = Number(limit);
  const cursor = Number(afterSequence);

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return res.status(400).json({
      success: false,
      message: "Limit must be between 1 and 100",
    });
  }

  if (!Number.isSafeInteger(cursor) || cursor < 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid sequence cursor",
    });
  }

  if (!["true", "false"].includes(includeUndone)) {
    return res.status(400).json({
      success: false,
      message: "includeUndone must be true or false",
    });
  }

  // 2. Verify innings
  const innings = await Innings.findById(id);

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  // 3. Verify parent match
  const match = await Match.exists({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  // 4. Construct query
  const filter = {
    innings: id,
    sequence: { $gt: cursor },
  };

  if (includeUndone === "false") {
    filter.isUndone = false;
  }

  // 5. Fetch delivery history
  const deliveries = await BallEvent.find(filter)
    .populate("striker", "name")
    .populate("nonStriker", "name")
    .populate("bowler", "name")
    .populate("wicket.playerOut", "name")
    .populate("wicket.fielder", "name")
    .sort({ sequence: 1 })
    .limit(pageSize + 1)
    .lean();

  // 6. Calculate pagination metadata
  const hasMore = deliveries.length > pageSize;

  const data = deliveries.slice(0, pageSize);

  const nextCursor = hasMore ? data[data.length - 1].sequence : null;

  return res.status(200).json({
    success: true,
    count: data.length,
    hasMore,
    nextCursor,
    data,
  });
});

module.exports = {
  recordDelivery,
  undoLastDelivery,
  getDeliveryHistory,
};
