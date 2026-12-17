
const buildPartnershipStats = (deliveries, playerNames) => {
  const fallOfWickets = [];
  const partnerships = [];

  let totalRuns = 0;
  let totalWickets = 0;
  let currentPartnership = null;

  const formatOvers = (balls) =>
    `${Math.floor(balls / 6)}.${balls % 6}`;

  const getPlayerName = (id) =>
    playerNames.get(id) || "Unknown player";

  for (const ball of deliveries) {

    // 1. Ignore undone deliveries

    if (ball.isUndone) continue;

    const strikerId = String(ball.striker);
    const nonStrikerId = String(ball.nonStriker);

    // 2. Calculate total delivery runs

    const {
      wides = 0,
      noBalls = 0,
      byes = 0,
      legByes = 0
    } = ball.extras || {};

    const extraRuns =
      wides + noBalls + byes + legByes;

    const deliveryRuns =
      ball.runsOffBat + extraRuns;

    // 3. Initialize new partnership

    if (!currentPartnership) {
      currentPartnership = {
        partnershipNumber: partnerships.length + 1,

        batsmen: [
          {
            playerId: strikerId,
            name: getPlayerName(strikerId),
            runs: 0,
            balls: 0
          },
          {
            playerId: nonStrikerId,
            name: getPlayerName(nonStrikerId),
            runs: 0,
            balls: 0
          }
        ],

        runs: 0,
        legalBalls: 0,
        extras: 0,
        status: "UNBROKEN"
      };
    }

    // 4. Find current striker in partnership

    const striker = currentPartnership.batsmen.find(
      (player) => player.playerId === strikerId
    );

    const validPair = currentPartnership.batsmen.some(
      (player) => player.playerId === nonStrikerId
    );

    if (!striker || !validPair) {
      throw new Error("Inconsistent batting partnership");
    }

    // 5. Update individual contribution

    striker.runs += ball.runsOffBat;

    if (wides === 0) {
      striker.balls += 1;
    }

    // 6. Update partnership totals

    currentPartnership.runs += deliveryRuns;
    currentPartnership.extras += extraRuns;

    if (ball.isLegalDelivery) {
      currentPartnership.legalBalls += 1;
    }

    totalRuns += deliveryRuns;

    // 7. Handle fall of wicket

    if (ball.wicket) {
      totalWickets += 1;

      const playerOutId = String(
        ball.wicket.playerOut
      );

      const legalBallsAfter =
        ball.legalBallsBefore +
        (ball.isLegalDelivery ? 1 : 0);

      fallOfWickets.push({
        wicketNumber: totalWickets,
        score: totalRuns,
        overs: formatOvers(legalBallsAfter),

        playerId: playerOutId,
        playerName: getPlayerName(playerOutId),

        wicketType: ball.wicket.kind,
        deliverySequence: ball.sequence
      });

      // Finish current partnership

      currentPartnership.status = "BROKEN";

      partnerships.push(currentPartnership);

      // Next delivery initializes new partnership

      currentPartnership = null;
    }
  }

  // 8. Preserve final unbroken partnership

  if (currentPartnership) {
    partnerships.push(currentPartnership);
  }

  return {
    fallOfWickets,
    partnerships
  };
};

module.exports = buildPartnershipStats;
