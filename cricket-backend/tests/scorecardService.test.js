
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  buildInningsScorecard,
  formatOvers
} = require("../src/services/scorecardService");

// Mock player names

const playerNames = new Map([
  ["P1", "Batsman 1"],
  ["P2", "Batsman 2"],
  ["P3", "Batsman 3"],
  ["B1", "Bowler 1"]
]);

// Mock innings

const innings = {
  _id: "INNINGS_1",
  inningsNumber: 1,
  battingTeam: "TEAM_A",
  bowlingTeam: "TEAM_B",
  totalRuns: 0,
  wickets: 0,
  legalBalls: 0,
  oversLimit: 20,
  status: "IN_PROGRESS",
  target: null
};

// Reusable mock delivery factory

const createDelivery = (overrides = {}) => ({
  striker: "P1",
  nonStriker: "P2",
  bowler: "B1",

  runsOffBat: 0,
  boundary: 0,

  extras: {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0
  },

  isLegalDelivery: true,
  legalBallsBefore: 0,
  isUndone: false,
  wicket: null,

  ...overrides
});

// TEST 1: Over notation

test("Converts legal balls into cricket over notation", () => {
  assert.equal(formatOvers(0), "0.0");
  assert.equal(formatOvers(6), "1.0");
  assert.equal(formatOvers(17), "2.5");
  assert.equal(formatOvers(120), "20.0");
});

// TEST 2: Batting statistics

test("Calculates runs, boundaries and strike rate", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4,
      boundary: 4
    }),
    createDelivery({
      runsOffBat: 6,
      boundary: 6,
      legalBallsBefore: 1
    }),
    createDelivery({
      runsOffBat: 2,
      legalBallsBefore: 2
    })
  ];

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  const batter = result.batting[0];

  assert.equal(batter.runs, 12);
  assert.equal(batter.balls, 3);
  assert.equal(batter.fours, 1);
  assert.equal(batter.sixes, 1);
  assert.equal(batter.strikeRate, 400);
});

// TEST 3: Extras calculation

test("Calculates wides, no-balls, byes and leg-byes", () => {
  const deliveries = [
    createDelivery({
      extras: { wides: 1 },
      isLegalDelivery: false
    }),
    createDelivery({
      extras: { noBalls: 1 },
      isLegalDelivery: false
    }),
    createDelivery({
      extras: { byes: 1 }
    }),
    createDelivery({
      extras: { legByes: 2 },
      legalBallsBefore: 1
    })
  ];

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  assert.equal(result.extras.total, 5);

  assert.equal(result.batting[0].runs, 0);
  assert.equal(result.batting[0].balls, 3);

  assert.equal(result.bowling[0].runs, 2);
  assert.equal(result.bowling[0].legalBalls, 2);
  assert.equal(result.bowling[0].economy, 6);
});

// TEST 4: Undone delivery exclusion

test("Ignores undone deliveries", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4,
      boundary: 4
    }),
    createDelivery({
      runsOffBat: 6,
      boundary: 6,
      isUndone: true
    })
  ];

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  assert.equal(result.batting[0].runs, 4);
  assert.equal(result.batting[0].balls, 1);
  assert.equal(result.batting[0].sixes, 0);

  assert.equal(result.bowling[0].runs, 4);
  assert.equal(result.bowling[0].legalBalls, 1);
});

// TEST 5: Wicket calculation

test("Records dismissed batsman and bowler wicket", () => {
  const deliveries = [
    createDelivery({
      wicket: {
        kind: "BOWLED",
        playerOut: "P1",
        fielder: null
      }
    })
  ];

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  assert.equal(result.batting[0].isOut, true);
  assert.equal(
    result.batting[0].dismissal.kind,
    "BOWLED"
  );
  assert.equal(result.bowling[0].wickets, 1);
});

// TEST 6: Maiden over

test("Records a completed zero-run over as maiden", () => {
  const deliveries = Array.from(
    { length: 6 },
    (_, index) => createDelivery({
      legalBallsBefore: index
    })
  );

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  assert.equal(result.bowling[0].legalBalls, 6);
  assert.equal(result.bowling[0].overs, "1.0");
  assert.equal(result.bowling[0].maidens, 1);
  assert.equal(result.bowling[0].economy, 0);
});

// TEST 7: Incomplete over

test("Does not count an incomplete over as maiden", () => {
  const deliveries = Array.from(
    { length: 5 },
    (_, index) => createDelivery({
      legalBallsBefore: index
    })
  );

  const result = buildInningsScorecard(
    innings,
    deliveries,
    playerNames
  );

  assert.equal(result.bowling[0].overs, "0.5");
  assert.equal(result.bowling[0].maidens, 0);
});

// TEST 8: Did not bat players

test("Identifies players who did not bat", () => {
  const result = buildInningsScorecard(
    innings,
    [createDelivery()],
    playerNames,
    ["P1", "P2", "P3"]
  );

  assert.equal(result.didNotBat.length, 1);
  assert.equal(result.didNotBat[0].playerId, "P3");
});

// TEST 9: Empty innings

test("Handles innings with no deliveries", () => {
  const result = buildInningsScorecard(
    innings,
    [],
    playerNames
  );

  assert.equal(result.totalRuns, 0);
  assert.equal(result.wickets, 0);
  assert.equal(result.overs, "0.0");
  assert.equal(result.batting.length, 0);
  assert.equal(result.bowling.length, 0);
  assert.equal(result.extras.total, 0);
});
