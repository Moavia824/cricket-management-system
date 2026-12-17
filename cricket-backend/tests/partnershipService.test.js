
const { test } = require("node:test");
const assert = require("node:assert/strict");

const buildPartnershipStats = require(
  "../src/services/partnershipService"
);

const playerNames = new Map([
  ["P1", "Batsman 1"],
  ["P2", "Batsman 2"],
  ["P3", "Batsman 3"]
]);

// Reusable mock delivery factory

const createDelivery = (overrides = {}) => ({
  sequence: 1,
  striker: "P1",
  nonStriker: "P2",
  runsOffBat: 0,

  extras: {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0
  },

  legalBallsBefore: 0,
  isLegalDelivery: true,
  isUndone: false,
  wicket: null,

  ...overrides
});

// TEST 1: Partnership runs

test("Calculates individual and total partnership runs", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4
    }),

    createDelivery({
      sequence: 2,
      runsOffBat: 2,
      legalBallsBefore: 1
    })
  ];

  const result = buildPartnershipStats(
    deliveries,
    playerNames
  );

  assert.equal(result.partnerships.length, 1);
  assert.equal(result.partnerships[0].runs, 6);
  assert.equal(result.partnerships[0].legalBalls, 2);
  assert.equal(result.partnerships[0].batsmen[0].runs, 6);
  assert.equal(result.partnerships[0].status, "UNBROKEN");
});

// TEST 2: Strike rotation

test("Strike rotation does not create a new partnership", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 1
    }),

    createDelivery({
      sequence: 2,
      striker: "P2",
      nonStriker: "P1",
      runsOffBat: 4,
      legalBallsBefore: 1
    })
  ];

  const result = buildPartnershipStats(
    deliveries,
    playerNames
  );

  assert.equal(result.partnerships.length, 1);
  assert.equal(result.partnerships[0].runs, 5);
  assert.equal(result.partnerships[0].batsmen[0].runs, 1);
  assert.equal(result.partnerships[0].batsmen[1].runs, 4);
});

// TEST 3: Extras are included in partnership

test("Includes extras without increasing legal balls for wides", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4
    }),

    createDelivery({
      sequence: 2,
      extras: { wides: 1 },
      isLegalDelivery: false,
      legalBallsBefore: 1
    })
  ];

  const result = buildPartnershipStats(
    deliveries,
    playerNames
  );

  assert.equal(result.partnerships[0].runs, 5);
  assert.equal(result.partnerships[0].extras, 1);
  assert.equal(result.partnerships[0].legalBalls, 1);
  assert.equal(result.partnerships[0].batsmen[0].runs, 4);
  assert.equal(result.partnerships[0].batsmen[0].balls, 1);
});

// TEST 4: Fall of wicket and new partnership

test("Records fall of wicket and starts a new partnership", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4
    }),

    createDelivery({
      sequence: 2,
      legalBallsBefore: 1,
      wicket: {
        kind: "BOWLED",
        playerOut: "P1"
      }
    }),

    createDelivery({
      sequence: 3,
      striker: "P3",
      nonStriker: "P2",
      runsOffBat: 6,
      legalBallsBefore: 2
    })
  ];

  const result = buildPartnershipStats(
    deliveries,
    playerNames
  );

  assert.equal(result.fallOfWickets.length, 1);

  assert.equal(result.fallOfWickets[0].score, 4);
  assert.equal(result.fallOfWickets[0].overs, "0.2");
  assert.equal(result.fallOfWickets[0].playerId, "P1");

  assert.equal(result.partnerships.length, 2);

  assert.equal(result.partnerships[0].runs, 4);
  assert.equal(result.partnerships[0].status, "BROKEN");

  assert.equal(result.partnerships[1].runs, 6);
  assert.equal(result.partnerships[1].status, "UNBROKEN");
});

// TEST 5: Ignore undone runs and wickets

test("Ignores undone deliveries in partnership and FOW", () => {
  const deliveries = [
    createDelivery({
      runsOffBat: 4
    }),

    createDelivery({
      sequence: 2,
      runsOffBat: 6,
      isUndone: true,
      legalBallsBefore: 1
    }),

    createDelivery({
      sequence: 3,
      isUndone: true,
      legalBallsBefore: 1,
      wicket: {
        kind: "BOWLED",
        playerOut: "P1"
      }
    }),

    createDelivery({
      sequence: 4,
      runsOffBat: 2,
      legalBallsBefore: 1
    })
  ];

  const result = buildPartnershipStats(
    deliveries,
    playerNames
  );

  assert.equal(result.fallOfWickets.length, 0);
  assert.equal(result.partnerships.length, 1);
  assert.equal(result.partnerships[0].runs, 6);
  assert.equal(result.partnerships[0].legalBalls, 2);
});

// TEST 6: Empty innings

test("Handles an innings without deliveries", () => {
  const result = buildPartnershipStats(
    [],
    playerNames
  );

  assert.deepEqual(result.fallOfWickets, []);
  assert.deepEqual(result.partnerships, []);
});
