
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  getEffectiveBalls,
  buildPointsTable
} = require("../src/services/pointsTableService");

// Mock teams

const teams = [
  {
    _id: "A",
    name: "Mumbai Warriors",
    shortName: "MW",
    isDeleted: false
  },
  {
    _id: "B",
    name: "Delhi Titans",
    shortName: "DT",
    isDeleted: false
  }
];

// Mock completed match

const completedMatch = {
  _id: "M1",
  teamA: "A",
  teamB: "B",
  status: "COMPLETED",
  isDeleted: false,
  result: {
    type: "WIN",
    winnerTeam: "B"
  }
};

// Mock innings representing our actual test match

const completedInnings = [
  {
    match: "M1",
    battingTeam: "A",
    bowlingTeam: "B",
    inningsNumber: 1,
    status: "COMPLETED",
    oversLimit: 20,
    totalRuns: 17,
    wickets: 10,
    legalBalls: 17
  },
  {
    match: "M1",
    battingTeam: "B",
    bowlingTeam: "A",
    inningsNumber: 2,
    status: "COMPLETED",
    oversLimit: 20,
    totalRuns: 18,
    wickets: 0,
    legalBalls: 3
  }
];

// Reusable helper

const findTeam = (table, teamId) =>
  table.find((team) => team.teamId === teamId);

// TEST 1: All-out effective balls

test("Uses full quota of balls when team is all out", () => {
  const innings = {
    wickets: 10,
    oversLimit: 20,
    legalBalls: 17
  };

  assert.equal(getEffectiveBalls(innings), 120);
});

// TEST 2: Successful chase effective balls

test("Uses actual legal balls for successful chase", () => {
  const innings = {
    wickets: 0,
    oversLimit: 20,
    legalBalls: 3
  };

  assert.equal(getEffectiveBalls(innings), 3);
});

// TEST 3: Win, loss and NRR calculation

test("Allocates win and loss points and calculates NRR", () => {
  const table = buildPointsTable(
    teams,
    [completedMatch],
    completedInnings
  );

  const winner = findTeam(table, "B");
  const loser = findTeam(table, "A");

  assert.equal(winner.rank, 1);
  assert.equal(winner.won, 1);
  assert.equal(winner.points, 2);
  assert.equal(winner.netRunRate, 35.15);

  assert.equal(loser.rank, 2);
  assert.equal(loser.lost, 1);
  assert.equal(loser.points, 0);
  assert.equal(loser.netRunRate, -35.15);
});

// TEST 4: Abandoned match

test("Allocates one point each for abandoned match", () => {
  const abandonedMatch = {
    _id: "M2",
    teamA: "A",
    teamB: "B",
    status: "ABANDONED"
  };

  const table = buildPointsTable(
    teams,
    [completedMatch, abandonedMatch],
    completedInnings
  );

  const teamA = findTeam(table, "A");
  const teamB = findTeam(table, "B");

  assert.equal(teamA.played, 2);
  assert.equal(teamB.played, 2);

  assert.equal(teamA.noResult, 1);
  assert.equal(teamB.noResult, 1);

  assert.equal(teamA.points, 1);
  assert.equal(teamB.points, 3);

  // NRR must remain unchanged

  assert.equal(teamA.netRunRate, -35.15);
  assert.equal(teamB.netRunRate, 35.15);
});

// TEST 5: Tied match

test("Allocates one point each for tied match", () => {
  const tiedMatch = {
    ...completedMatch,
    result: {
      type: "TIE",
      winnerTeam: null
    }
  };

  const tiedInnings = [
    {
      ...completedInnings[0],
      totalRuns: 100,
      wickets: 5,
      legalBalls: 120
    },
    {
      ...completedInnings[1],
      totalRuns: 100,
      wickets: 7,
      legalBalls: 120
    }
  ];

  const table = buildPointsTable(
    teams,
    [tiedMatch],
    tiedInnings
  );

  for (const team of table) {
    assert.equal(team.played, 1);
    assert.equal(team.tied, 1);
    assert.equal(team.points, 1);
    assert.equal(team.netRunRate, 0);
  }
});

// TEST 6: Ignore scheduled, live and deleted matches

test("Ignores unfinished and soft-deleted matches", () => {
  const matches = [
    {
      ...completedMatch,
      status: "SCHEDULED"
    },
    {
      ...completedMatch,
      status: "LIVE"
    },
    {
      ...completedMatch,
      isDeleted: true
    }
  ];

  const table = buildPointsTable(
    teams,
    matches,
    []
  );

  for (const team of table) {
    assert.equal(team.played, 0);
    assert.equal(team.points, 0);
    assert.equal(team.netRunRate, null);
  }
});

// TEST 7: Empty tournament

test("Includes registered teams without any matches", () => {
  const table = buildPointsTable(
    teams,
    [],
    []
  );

  assert.equal(table.length, 2);

  for (const team of table) {
    assert.equal(team.played, 0);
    assert.equal(team.won, 0);
    assert.equal(team.lost, 0);
    assert.equal(team.points, 0);
    assert.equal(team.netRunRate, null);
  }
});

// TEST 8: Multi-match cumulative NRR

test("Calculates cumulative NRR across multiple matches", () => {
  const secondMatch = {
    ...completedMatch,
    _id: "M2",
    result: {
      type: "WIN",
      winnerTeam: "A"
    }
  };

  const secondMatchInnings = [
    {
      ...completedInnings[0],
      match: "M2",
      totalRuns: 120,
      wickets: 5,
      legalBalls: 120
    },
    {
      ...completedInnings[1],
      match: "M2",
      totalRuns: 110,
      wickets: 7,
      legalBalls: 120
    }
  ];

  const table = buildPointsTable(
    teams,
    [completedMatch, secondMatch],
    [
      ...completedInnings,
      ...secondMatchInnings
    ]
  );

  const teamA = findTeam(table, "A");
  const teamB = findTeam(table, "B");

  assert.equal(teamA.played, 2);
  assert.equal(teamA.won, 1);
  assert.equal(teamA.lost, 1);
  assert.equal(teamA.points, 2);

  assert.equal(teamA.runsScored, 137);
  assert.equal(teamA.ballsFaced, 240);

  assert.equal(teamA.runsConceded, 128);
  assert.equal(teamA.ballsBowled, 123);

  assert.equal(teamA.netRunRate, -2.819);
  assert.equal(teamB.netRunRate, 2.819);

  // Equal points and wins: higher NRR ranks first

  assert.equal(teamB.rank, 1);
  assert.equal(teamA.rank, 2);
});
