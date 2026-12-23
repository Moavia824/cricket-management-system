import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';

import {
  formatScore,
  formatMatchDate,
  formatMatchResult,
} from '../../utils/cricketFormatters';

import './MatchCard.css';

function TeamRow({ team, innings, scheduled }) {
  return (
    <div className="match-team">
      <div className="team-identity">
        <div className="team-avatar">
          {team?.shortName || '—'}
        </div>

        <span className="team-name">
          {team?.name || 'Unknown team'}
        </span>
      </div>

      <div className="team-score">
        <strong>{formatScore(innings)}</strong>

        {innings ? (
          <span>
            {innings.overs} / {innings.oversLimit} overs
          </span>
        ) : (
          <span>{scheduled ? 'Not started' : 'Yet to bat'}</span>
        )}
      </div>
    </div>
  );
}

function MatchCard({ match }) {
  const innings = match.innings || [];

  const findInnings = (team) =>
    team
      ? innings.find((item) => item.battingTeam?._id === team._id)
      : undefined;

  const teamAInnings = findInnings(match.teamA);
  const teamBInnings = findInnings(match.teamB);

  const isScheduled = match.status === 'SCHEDULED';
  const isCompleted = match.status === 'COMPLETED';

  const currentChase = innings.find(
    (item) =>
      item.inningsNumber === 2 &&
      item.status === 'IN_PROGRESS' &&
      item.target !== null
  );

  return (
    <Card className="match-card">
      <div className="match-card-header">
        <span className="match-tournament">
          {match.tournament?.name || 'Tournament'}
          {' · '}
          {match.tournament?.format || '—'}
        </span>

        <StatusBadge status={match.status} />
      </div>

      <TeamRow
        team={match.teamA}
        innings={teamAInnings}
        scheduled={isScheduled}
      />

      <TeamRow
        team={match.teamB}
        innings={teamBInnings}
        scheduled={isScheduled}
      />

      <div className="match-card-footer">
        {isCompleted ? (
          <p className="match-result">
            {formatMatchResult(match.result)}
          </p>
        ) : isScheduled ? (
          <p>{formatMatchDate(match.matchDate)}</p>
        ) : currentChase ? (
          <p>
            {currentChase.runsNeeded} runs needed from{' '}
            {currentChase.remainingBalls} balls
          </p>
        ) : (
          <p>Match in progress</p>
        )}
      </div>
    </Card>
  );
}

export default MatchCard;