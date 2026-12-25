import Card from "../common/Card";
import StatusBadge from "../common/StatusBadge";
import { Link } from "react-router-dom";

import {
  formatScore,
  formatMatchDate,
  formatMatchResult,
} from "../../utils/cricketFormatters";

import "./MatchCard.css";

function TeamRow({ team, innings, scheduled, showScores }) {
  return (
    <div className="match-team">
      <div className="team-identity">
        <div className="team-avatar">{team?.shortName || "—"}</div>

        <span className="team-name">{team?.name || "Unknown team"}</span>
      </div>

      {showScores && (
        <div className="team-score">
          <strong>{formatScore(innings)}</strong>

          {innings ? (
            <span>
              {innings.overs} / {innings.oversLimit} overs
            </span>
          ) : (
            <span>{scheduled ? "Not started" : "Yet to bat"}</span>
          )}
        </div>
      )}
    </div>
  );
}

function MatchCard({ match, showScores = true }) {
  const innings = match.innings || [];

  const findInnings = (team) =>
    team
      ? innings.find((item) => item.battingTeam?._id === team._id)
      : undefined;

  const isScheduled = match.status === "SCHEDULED";
  const isCompleted = match.status === "COMPLETED";
  const isAbandoned = match.status === "ABANDONED";

  const currentChase = innings.find(
    (item) =>
      item.inningsNumber === 2 &&
      item.status === "IN_PROGRESS" &&
      item.target !== null,
  );

  const tournamentLabel = [
    match.tournament?.name || "Tournament",
    match.tournament?.format,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card className="match-card">
      <div className="match-card-header">
        <span className="match-tournament">{tournamentLabel}</span>

        <StatusBadge status={match.status} />
      </div>

      <TeamRow
        team={match.teamA}
        innings={findInnings(match.teamA)}
        scheduled={isScheduled}
        showScores={showScores}
      />

      <TeamRow
        team={match.teamB}
        innings={findInnings(match.teamB)}
        scheduled={isScheduled}
        showScores={showScores}
      />

      <div className="match-card-footer">
        {!showScores && !isScheduled && (
          <p>{formatMatchDate(match.matchDate)}</p>
        )}

        {isCompleted ? (
          <p className="match-result">{formatMatchResult(match.result)}</p>
        ) : isAbandoned ? (
          <p>{match.abandonReason || "Match abandoned"}</p>
        ) : isScheduled ? (
          <p>{formatMatchDate(match.matchDate)}</p>
        ) : currentChase ? (
          <p>
            {currentChase.runsNeeded === 0
              ? "Target achieved — awaiting match confirmation"
              : currentChase.remainingBalls === 0
                ? "Scoring finished — awaiting match confirmation"
                : `${currentChase.runsNeeded} runs needed from ` +
                  `${currentChase.remainingBalls} balls`}
          </p>
        ) : (
          <p>Match in progress</p>
        )}
      </div>
      <Link
        to={`/matches/${match._id}`}
        className="match-details-link btn btn--secondary"
      >
        {isScheduled ? "Match Details" : "View Scorecard"}
      </Link>
    </Card>
  );
}

export default MatchCard;
