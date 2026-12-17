
const { test } = require("node:test");
const assert = require("node:assert/strict");

const calculateMatchResult = require(
  "../src/services/matchResultService"
);

const TEAM_A = "Mumbai Warriors";
const TEAM_B = "Delhi Titans";

// TEST 1: Chasing team wins by 10 wickets

test("Chasing team wins by 10 wickets", () => {
  const firstInnings = {
    battingTeam: TEAM_A,
    totalRuns: 17,
    wickets: 10
  };

  const secondInnings = {
    battingTeam: TEAM_B,
    totalRuns: 18,
    wickets: 0
  };

  const result = calculateMatchResult(
    firstInnings,
    secondInnings
  );

  assert.deepEqual(result, {
    type: "WIN",
    winnerTeam: TEAM_B,
    margin: 10,
    marginType: "WICKETS"
  });
});

// TEST 2: Chasing team wins by 4 wickets

test("Chasing team wins by 4 wickets", () => {
  const result = calculateMatchResult(
    {
      battingTeam: TEAM_A,
      totalRuns: 150
    },
    {
      battingTeam: TEAM_B,
      totalRuns: 151,
      wickets: 6
    }
  );

  assert.deepEqual(result, {
    type: "WIN",
    winnerTeam: TEAM_B,
    margin: 4,
    marginType: "WICKETS"
  });
});

// TEST 3: Defending team wins by 25 runs

test("Defending team wins by 25 runs", () => {
  const result = calculateMatchResult(
    {
      battingTeam: TEAM_A,
      totalRuns: 150
    },
    {
      battingTeam: TEAM_B,
      totalRuns: 125,
      wickets: 10
    }
  );

  assert.deepEqual(result, {
    type: "WIN",
    winnerTeam: TEAM_A,
    margin: 25,
    marginType: "RUNS"
  });
});

// TEST 4: Match tied

test("Match ends in a tie", () => {
  const result = calculateMatchResult(
    {
      battingTeam: TEAM_A,
      totalRuns: 150
    },
    {
      battingTeam: TEAM_B,
      totalRuns: 150,
      wickets: 10
    }
  );

  assert.deepEqual(result, {
    type: "TIE",
    winnerTeam: null,
    margin: 0,
    marginType: null
  });
});

// TEST 5: Victory by one wicket

test("Chasing team wins by one wicket", () => {
  const result = calculateMatchResult(
    {
      battingTeam: TEAM_A,
      totalRuns: 100
    },
    {
      battingTeam: TEAM_B,
      totalRuns: 101,
      wickets: 9
    }
  );

  assert.deepEqual(result, {
    type: "WIN",
    winnerTeam: TEAM_B,
    margin: 1,
    marginType: "WICKETS"
  });
});

// TEST 6: Victory by one run

test("Defending team wins by one run", () => {
  const result = calculateMatchResult(
    {
      battingTeam: TEAM_A,
      totalRuns: 100
    },
    {
      battingTeam: TEAM_B,
      totalRuns: 99,
      wickets: 10
    }
  );

  assert.deepEqual(result, {
    type: "WIN",
    winnerTeam: TEAM_A,
    margin: 1,
    marginType: "RUNS"
  });
});
