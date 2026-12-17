
const calculateMatchResult = (firstInnings, secondInnings) => {
  const firstScore = firstInnings.totalRuns;
  const secondScore = secondInnings.totalRuns;

  // Case 1: Chasing team wins

  if (secondScore > firstScore) {
    return {
      type: "WIN",
      winnerTeam: secondInnings.battingTeam,
      margin: 10 - secondInnings.wickets,
      marginType: "WICKETS"
    };
  }

  // Case 2: Defending team wins

  if (firstScore > secondScore) {
    return {
      type: "WIN",
      winnerTeam: firstInnings.battingTeam,
      margin: firstScore - secondScore,
      marginType: "RUNS"
    };
  }

  // Case 3: Match tied

  return {
    type: "TIE",
    winnerTeam: null,
    margin: 0,
    marginType: null
  };
};

module.exports = calculateMatchResult;
