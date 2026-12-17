
const Innings = require("../models/Innings");
const Match = require("../models/Match");
const asyncHandler = require("../utils/asyncHandler");
const mongoose = require("mongoose");
const Player = require("../models/Player");
const BallEvent = require("../models/BallEvent");
const calculateMatchResult = require("../services/matchResultService");

// Convert legal balls into scoreboard overs

const formatInnings = (innings) => {

  const overs = Math.floor(innings.legalBalls / 6);

  const balls = innings.legalBalls % 6;

  const scoringFinished =
    innings.status !== "IN_PROGRESS" ||
    innings.wickets >= 10 ||
    innings.legalBalls >= innings.oversLimit * 6 ||
    (
      innings.target !== null &&
      innings.totalRuns >= innings.target
    );

  return {
    ...innings,

    overs: `${overs}.${balls}`,

    remainingBalls: scoringFinished
      ? 0
      : Math.max(
          0,
          innings.oversLimit * 6 - innings.legalBalls
        )
  };
};

// GET ALL INNINGS OF A MATCH
const getInningsByMatch = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const match = await Match.findOne({
    _id: id,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  const innings = await Innings.find({
    match: id,
  })
    .populate("battingTeam", "name shortName")
    .populate("bowlingTeam", "name shortName")
    .sort({ inningsNumber: 1 })
    .lean();

  return res.status(200).json({
    success: true,
    count: innings.length,
    data: innings.map(formatInnings),
  });
});

// GET SPECIFIC INNINGS
const getInningsById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const innings = await Innings.findById(id)
    .populate("battingTeam", "name shortName")
    .populate("bowlingTeam", "name shortName")
    .lean();

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  const match = await Match.findOne({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: formatInnings(innings),
  });
});

const setupInnings = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { striker, nonStriker, bowler } = req.body || {};

  // 1. Validate required fields
  if (!striker || !nonStriker || !bowler) {
    return res.status(400).json({
      success: false,
      message: "Striker, non-striker and bowler are required",
    });
  }

  // 2. Validate ObjectIds
  const playerIds = [striker, nonStriker, bowler];

  if (
    playerIds.some(
      (playerId) =>
        typeof playerId !== "string" ||
        !mongoose.Types.ObjectId.isValid(playerId)
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid player ID",
    });
  }

  const strikerId = striker.toLowerCase();
  const nonStrikerId = nonStriker.toLowerCase();
  const bowlerId = bowler.toLowerCase();

  // 3. Prevent duplicate player selection
  if (
    new Set([strikerId, nonStrikerId, bowlerId]).size !== 3
  ) {
    return res.status(400).json({
      success: false,
      message: "Selected players must be different",
    });
  }

  // 4. Verify innings
  const innings = await Innings.findById(id);

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  if (innings.status !== "IN_PROGRESS") {
    return res.status(409).json({
      success: false,
      message: "Innings is not in progress",
    });
  }

  // 5. Verify match
  const match = await Match.findOne({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  if (match.status !== "LIVE") {
    return res.status(409).json({
      success: false,
      message: "Match must be live",
    });
  }

  // 6. Verify opening players are not already configured
  if (
    innings.currentStriker ||
    innings.currentNonStriker ||
    innings.currentBowler
  ) {
    return res.status(409).json({
      success: false,
      message: "Opening players have already been configured",
    });
  }

  // 7. Verify Playing XI exists
  if (
    match.teamAPlayers.length !== 11 ||
    match.teamBPlayers.length !== 11
  ) {
    return res.status(409).json({
      success: false,
      message: "Playing XI must be configured first",
    });
  }

  // 8. Determine batting and bowling lineups
  const isTeamABatting = innings.battingTeam.equals(
    match.teamA
  );

  const battingPlayers = (
    isTeamABatting
      ? match.teamAPlayers
      : match.teamBPlayers
  ).map((playerId) => playerId.toString());

  const bowlingPlayers = (
    isTeamABatting
      ? match.teamBPlayers
      : match.teamAPlayers
  ).map((playerId) => playerId.toString());

  // 9. Verify selected batsmen
  if (
    !battingPlayers.includes(strikerId) ||
    !battingPlayers.includes(nonStrikerId)
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Striker and non-striker must belong to the batting Playing XI",
    });
  }

  // 10. Verify selected bowler
  if (!bowlingPlayers.includes(bowlerId)) {
    return res.status(400).json({
      success: false,
      message: "Bowler must belong to the bowling Playing XI",
    });
  }

  // 11. Verify selected players are active
  const activePlayers = await Player.find({
    isDeleted: false,
    $or: [
      {
        _id: { $in: [strikerId, nonStrikerId] },
        team: innings.battingTeam,
      },
      {
        _id: bowlerId,
        team: innings.bowlingTeam,
      },
    ],
  });

  if (activePlayers.length !== 3) {
    return res.status(400).json({
      success: false,
      message: "One or more selected players are invalid or inactive",
    });
  }

  // 12. Initialize players atomically
  const updatedInnings = await Innings.findOneAndUpdate(
    {
      _id: id,
      status: "IN_PROGRESS",
      currentStriker: null,
      currentNonStriker: null,
      currentBowler: null,
      legalBalls: 0,
      totalRuns: 0,
      wickets: 0,
    },
    {
      $set: {
        currentStriker: strikerId,
        currentNonStriker: nonStrikerId,
        currentBowler: bowlerId,
        nextDeliverySequence: 1,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedInnings) {
    return res.status(409).json({
      success: false,
      message: "Innings setup is no longer available",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Innings setup completed successfully",
    data: updatedInnings,
  });
});

const selectBowler = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { bowler } = req.body || {};

  // 1. Validate bowler ID
  if (
    typeof bowler !== "string" ||
    !mongoose.Types.ObjectId.isValid(bowler)
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid bowler ID is required",
    });
  }

  const bowlerId = bowler.toLowerCase();

  // 2. Verify innings
  const innings = await Innings.findById(id);

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  if (
    innings.status !== "IN_PROGRESS" ||
    innings.legalBalls >= innings.oversLimit * 6 ||
    innings.wickets >= 10 ||
    (
      innings.target !== null &&
      innings.totalRuns >= innings.target
    )
  ) {
    return res.status(409).json({
      success: false,
      message: "Innings is not available for bowling",
    });
  }

  // 3. Verify match
  const match = await Match.findOne({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  if (match.status !== "LIVE") {
    return res.status(409).json({
      success: false,
      message: "Match must be live",
    });
  }

  // 4. Check whether bowler is already selected
  if (innings.currentBowler) {
    return res.status(409).json({
      success: false,
      message: "Bowler already selected for this over",
    });
  }

  // 5. Verify previous over has completed
  if (
    innings.legalBalls === 0 ||
    innings.legalBalls % 6 !== 0
  ) {
    return res.status(409).json({
      success: false,
      message: "Bowler can only be changed after an over",
    });
  }

  // 6. Find bowling Playing XI
  const bowlingPlayers = (
    innings.bowlingTeam.equals(match.teamA)
      ? match.teamAPlayers
      : match.teamBPlayers
  ).map((playerId) => playerId.toString());

  if (!bowlingPlayers.includes(bowlerId)) {
    return res.status(400).json({
      success: false,
      message: "Bowler must belong to the bowling Playing XI",
    });
  }

  // 7. Verify active player
  const player = await Player.findOne({
    _id: bowlerId,
    team: innings.bowlingTeam,
    isDeleted: false,
  });

  if (!player) {
    return res.status(400).json({
      success: false,
      message: "Invalid or inactive bowler",
    });
  }

  // 8. Find previous over's bowler
  const lastDelivery = await BallEvent.findOne({
    innings: id,
    isLegalDelivery: true,
    isUndone: false,
  }).sort({ sequence: -1 });

  if (!lastDelivery) {
    return res.status(409).json({
      success: false,
      message: "Previous delivery history not found",
    });
  }

  if (lastDelivery.bowler.toString() === bowlerId) {
    return res.status(400).json({
      success: false,
      message: "Same bowler cannot bowl consecutive overs",
    });
  }

  // 9. Check bowler quota
  const maxOversPerBowler = Math.ceil(
    innings.oversLimit / 5
  );

  const bowledLegalBalls = await BallEvent.countDocuments({
    innings: id,
    bowler: bowlerId,
    isLegalDelivery: true,
    isUndone: false,
  });

  if (bowledLegalBalls >= maxOversPerBowler * 6) {
    return res.status(400).json({
      success: false,
      message: "Bowler has reached the maximum overs limit",
    });
  }

  // 10. Save next bowler atomically
  const updatedInnings = await Innings.findOneAndUpdate(
    {
      _id: id,
      status: "IN_PROGRESS",
      currentBowler: null,
      legalBalls: innings.legalBalls,
      nextDeliverySequence: innings.nextDeliverySequence,
    },
    {
      $set: {
        currentBowler: bowlerId,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedInnings) {
    return res.status(409).json({
      success: false,
      message: "Innings state has already changed",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Bowler selected successfully",
    data: updatedInnings,
  });
});

const selectNextBatsman = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { player } = req.body || {};

  // 1. Validate player ID
  if (
    typeof player !== "string" ||
    !mongoose.Types.ObjectId.isValid(player)
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid batsman ID is required",
    });
  }

  const playerId = player.toLowerCase();

  // 2. Verify innings
  const innings = await Innings.findById(id);

  if (!innings) {
    return res.status(404).json({
      success: false,
      message: "Innings not found",
    });
  }

  if (
    innings.status !== "IN_PROGRESS" ||
    innings.wickets >= 10 ||
    innings.legalBalls >= innings.oversLimit * 6 ||
    (
      innings.target !== null &&
      innings.totalRuns >= innings.target
    )
  ) {
    return res.status(409).json({
      success: false,
      message: "Innings is not available for batting",
    });
  }

  // 3. Verify match
  const match = await Match.findOne({
    _id: innings.match,
    isDeleted: false,
  });

  if (!match) {
    return res.status(404).json({
      success: false,
      message: "Match not found",
    });
  }

  if (match.status !== "LIVE") {
    return res.status(409).json({
      success: false,
      message: "Match must be live",
    });
  }

  // 4. Identify vacant batting position
  const strikerMissing = !innings.currentStriker;
  const nonStrikerMissing = !innings.currentNonStriker;

  if (strikerMissing && nonStrikerMissing) {
    return res.status(409).json({
      success: false,
      message: "Opening players must be configured first",
    });
  }

  if (!strikerMissing && !nonStrikerMissing) {
    return res.status(409).json({
      success: false,
      message: "Both batting positions are already occupied",
    });
  }

  if (innings.wickets === 0) {
    return res.status(409).json({
      success: false,
      message: "No wicket recorded in this innings",
    });
  }

  // 5. Verify batting Playing XI
  const battingPlayers = (
    innings.battingTeam.equals(match.teamA)
      ? match.teamAPlayers
      : match.teamBPlayers
  ).map((playerId) => playerId.toString());

  if (!battingPlayers.includes(playerId)) {
    return res.status(400).json({
      success: false,
      message: "Player must belong to the batting Playing XI",
    });
  }

  // 6. Prevent dismissed batsman from returning
  const dismissed = innings.dismissedPlayers.some(
    (id) => id.toString() === playerId
  );

  if (dismissed) {
    return res.status(400).json({
      success: false,
      message: "Dismissed batsman cannot bat again",
    });
  }

  // 7. Prevent duplicate active batsman
  if (
    innings.currentStriker?.toString() === playerId ||
    innings.currentNonStriker?.toString() === playerId
  ) {
    return res.status(400).json({
      success: false,
      message: "Player is already batting",
    });
  }

  // 8. Verify active player
  const activePlayer = await Player.exists({
    _id: playerId,
    team: innings.battingTeam,
    isDeleted: false,
  });

  if (!activePlayer) {
    return res.status(400).json({
      success: false,
      message: "Invalid or inactive batsman",
    });
  }

  // 9. Select the empty batting position
  const position = strikerMissing
    ? "currentStriker"
    : "currentNonStriker";

  // 10. Update innings atomically
  const updatedInnings = await Innings.findOneAndUpdate(
    {
      _id: id,
      status: "IN_PROGRESS",
      currentStriker: innings.currentStriker ?? null,
      currentNonStriker: innings.currentNonStriker ?? null,
      nextDeliverySequence: innings.nextDeliverySequence,
      legalBalls: innings.legalBalls,
      wickets: innings.wickets,
    },
    {
      $set: {
        [position]: playerId,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedInnings) {
    return res.status(409).json({
      success: false,
      message: "Innings state has already changed",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Next batsman selected successfully",
    data: updatedInnings,
  });
});

const completeInnings = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await Innings.init();

  const session = await mongoose.startSession();

  let response;

  try {
    await session.withTransaction(async () => {

      // 1. Find innings

      const innings = await Innings.findById(id).session(session);

      if (!innings) {
        response = {
          status: 404,
          body: {
            success: false,
            message: "Innings not found"
          }
        };
        return;
      }

      // 2. Prevent duplicate completion

      if (innings.status !== "IN_PROGRESS") {
        response = {
          status: 409,
          body: {
            success: false,
            message: "Innings is already completed"
          }
        };
        return;
      }

      // 3. Verify parent match

      const match = await Match.findById(
        innings.match
      ).session(session);

      if (!match || match.isDeleted) {
        response = {
          status: 404,
          body: {
            success: false,
            message: "Match not found"
          }
        };
        return;
      }

      if (match.status !== "LIVE") {
        response = {
          status: 409,
          body: {
            success: false,
            message: "Match is not live"
          }
        };
        return;
      }

      // 4. Check innings completion conditions

      const oversCompleted =
        innings.legalBalls >= innings.oversLimit * 6;

      const allOut = innings.wickets >= 10;

      const targetAchieved =
        innings.target !== null &&
        innings.totalRuns >= innings.target;

      if (!oversCompleted && !allOut && !targetAchieved) {
        response = {
          status: 409,
          body: {
            success: false,
            message: "Innings cannot be completed yet"
          }
        };
        return;
      }

      // ==========================================
      // CASE 1: COMPLETE FIRST INNINGS
      // ==========================================

      if (innings.inningsNumber === 1) {

        const existingSecondInnings = await Innings.findOne({
          match: match._id,
          inningsNumber: 2
        }).session(session);

        if (existingSecondInnings) {
          response = {
            status: 409,
            body: {
              success: false,
              message: "Second innings already exists"
            }
          };
          return;
        }

        innings.status = "COMPLETED";

        await innings.save({ session });

        const secondInnings = new Innings({
          match: match._id,
          battingTeam: innings.bowlingTeam,
          bowlingTeam: innings.battingTeam,
          inningsNumber: 2,
          oversLimit: innings.oversLimit,
          target: innings.totalRuns + 1,
          status: "IN_PROGRESS"
        });

        await secondInnings.save({ session });

        response = {
          status: 200,
          body: {
            success: true,
            message: "First innings completed successfully",
            data: {
              firstInnings: innings,
              secondInnings
            }
          }
        };

        return;
      }

      // ==========================================
      // CASE 2: COMPLETE SECOND INNINGS
      // ==========================================

      const firstInnings = await Innings.findOne({
        match: match._id,
        inningsNumber: 1,
        status: "COMPLETED"
      }).session(session);

      if (!firstInnings) {
        response = {
          status: 409,
          body: {
            success: false,
            message: "Completed first innings not found"
          }
        };
        return;
      }

      if (innings.target !== firstInnings.totalRuns + 1) {
        response = {
          status: 409,
          body: {
            success: false,
            message: "Innings target is inconsistent"
          }
        };
        return;
      }

      // Calculate match result

      const result = calculateMatchResult(
        firstInnings,
        innings
      );

      // Complete second innings

      innings.status = "COMPLETED";

      await innings.save({ session });

      // Complete match and save result

      match.status = "COMPLETED";
      match.completedAt = new Date();
      match.result = result;

      await match.save({ session });

      response = {
        status: 200,
        body: {
          success: true,
          message: "Match completed successfully",
          data: {
            match,
            firstInnings,
            secondInnings: innings,
            result
          }
        }
      };
    });

    return res.status(response.status).json(response.body);

  } finally {
    await session.endSession();
  }
});



module.exports = {
  getInningsByMatch,
  getInningsById,
  setupInnings,
  selectBowler,
  selectNextBatsman,
  completeInnings,
};
