const formatOvers = (balls) => {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
};
const buildPartnershipStats = require("./partnershipService");
const round = (value) => Number(value.toFixed(2));

const buildInningsScorecard = (
  innings,
  deliveries,
  playerNames,
  battingLineup = [],
) => {
  const battingStats = new Map();
  const bowlingStats = new Map();
  const overStats = new Map();

  const creditedWickets = ["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET"];

  // Initialize batting statistics

  const initializeBatter = (player) => {
    const id = player.toString();

    if (!battingStats.has(id)) {
      battingStats.set(id, {
        playerId: id,
        name: playerNames.get(id) || "Unknown player",
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: null,
      });
    }

    return battingStats.get(id);
  };

  // Initialize bowling statistics

  const initializeBowler = (player) => {
    const id = player.toString();

    if (!bowlingStats.has(id)) {
      bowlingStats.set(id, {
        playerId: id,
        name: playerNames.get(id) || "Unknown player",
        legalBalls: 0,
        maidens: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      });
    }

    return bowlingStats.get(id);
  };

  const extras = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  };

  // Process all valid deliveries

  for (const ball of deliveries) {
    if (ball.isUndone) continue;

    const striker = initializeBatter(ball.striker);

    initializeBatter(ball.nonStriker);

    const bowler = initializeBowler(ball.bowler);

    const { wides = 0, noBalls = 0, byes = 0, legByes = 0 } = ball.extras || {};

    // =====================================
    // BATTING STATISTICS
    // =====================================

    striker.runs += ball.runsOffBat;

    if (wides === 0) {
      striker.balls += 1;
    }

    if (ball.boundary === 4) {
      striker.fours += 1;
    }

    if (ball.boundary === 6) {
      striker.sixes += 1;
    }

    // =====================================
    // BOWLING STATISTICS
    // =====================================

    const runsConceded = ball.runsOffBat + wides + noBalls;

    bowler.runs += runsConceded;
    bowler.wides += wides;
    bowler.noBalls += noBalls;

    if (ball.isLegalDelivery) {
      bowler.legalBalls += 1;
    }

    // =====================================
    // EXTRAS
    // =====================================

    extras.wides += wides;
    extras.noBalls += noBalls;
    extras.byes += byes;
    extras.legByes += legByes;

    // =====================================
    // WICKET STATISTICS
    // =====================================

    if (ball.wicket) {
      const dismissedPlayer = initializeBatter(ball.wicket.playerOut);

      dismissedPlayer.isOut = true;

      dismissedPlayer.dismissal = {
        kind: ball.wicket.kind,
        bowler: creditedWickets.includes(ball.wicket.kind) ? bowler.name : null,
        fielder: ball.wicket.fielder
          ? playerNames.get(ball.wicket.fielder.toString())
          : null,
      };

      if (creditedWickets.includes(ball.wicket.kind)) {
        bowler.wickets += 1;
      }
    }

    // =====================================
    // OVER STATISTICS FOR MAIDENS
    // =====================================

    const overNumber = Math.floor(ball.legalBallsBefore / 6);

    if (!overStats.has(overNumber)) {
      overStats.set(overNumber, {
        bowlers: new Set(),
        legalBalls: 0,
        runsConceded: 0,
      });
    }

    const over = overStats.get(overNumber);

    over.bowlers.add(bowler.playerId);

    over.runsConceded += runsConceded;

    if (ball.isLegalDelivery) {
      over.legalBalls += 1;
    }
  }

  // Include selected batsmen who haven't faced a delivery

  if (innings.currentStriker) {
    initializeBatter(innings.currentStriker);
  }

  if (innings.currentNonStriker) {
    initializeBatter(innings.currentNonStriker);
  }

  // Include selected bowler before first delivery

  if (innings.currentBowler) {
    initializeBowler(innings.currentBowler);
  }

  // Calculate maiden overs

  for (const over of overStats.values()) {
    if (
      over.legalBalls === 6 &&
      over.runsConceded === 0 &&
      over.bowlers.size === 1
    ) {
      const bowlerId = [...over.bowlers][0];

      bowlingStats.get(bowlerId).maidens += 1;
    }
  }

  // Final batting scorecard

  const batting = [...battingStats.values()].map((player) => ({
    ...player,
    strikeRate:
      player.balls > 0 ? round((player.runs * 100) / player.balls) : null,
  }));

  // Final bowling scorecard

  const bowling = [...bowlingStats.values()].map((player) => ({
    ...player,
    overs: formatOvers(player.legalBalls),
    economy:
      player.legalBalls > 0
        ? round((player.runs * 6) / player.legalBalls)
        : null,
  }));

  // Players who did not bat

  const didNotBat = battingLineup
    .map((player) => player.toString())
    .filter((id) => !battingStats.has(id))
    .map((id) => ({
      playerId: id,
      name: playerNames.get(id) || "Unknown player",
    }));

  const { fallOfWickets, partnerships } = buildPartnershipStats(
    deliveries,
    playerNames,
  );

  return {
    inningsId: innings._id,
    inningsNumber: innings.inningsNumber,
    battingTeam: innings.battingTeam,
    bowlingTeam: innings.bowlingTeam,
    status: innings.status,
    totalRuns: innings.totalRuns,
    wickets: innings.wickets,
    overs: formatOvers(innings.legalBalls),
    oversLimit: innings.oversLimit,
    target: innings.target,

    extras: {
      ...extras,
      total: extras.wides + extras.noBalls + extras.byes + extras.legByes,
    },

    batting,
    bowling,
    didNotBat,
    fallOfWickets,
    partnerships,
  };
};

module.exports = {
  buildInningsScorecard,
  formatOvers,
};
