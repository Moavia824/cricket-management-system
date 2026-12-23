import { Link } from 'react-router-dom';

import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';

import {
  formatScore,
  formatMatchDate,
  formatMatchResult,
} from '../../utils/cricketFormatters';

import './MatchSummary.css';

function TeamSummary({ team, innings }) {
  return (
    <div className="summary-team">
      <div className="summary-team-avatar">
        {team?.shortName || '—'}
      </div>

      <h3>{team?.name || 'Unknown team'}</h3>

      <strong className="summary-team-score">
        {formatScore(innings)}
      </strong>

      {innings ? (
        <span className="summary-overs">
          {innings.overs} / {innings.oversLimit} overs
        </span>
      ) : (
        <span className="summary-overs">
          No innings recorded
        </span>
      )}
    </div>
  );
}

function MatchSummary({ match, innings }) {
  const findInnings = (team) =>
    team
      ? innings.find(
          (item) => item.battingTeam?._id === team._id
        )
      : undefined;

  const tournamentLabel = [
    match.tournament?.name || 'Tournament',
    match.tournament?.format,
  ].filter(Boolean).join(' · ');

  const tossDecision =
    match.tossDecision === 'BAT'
      ? 'bat'
      : match.tossDecision === 'BOWL'
        ? 'bowl'
        : null;

  return (
    <Card className="match-summary">
      <div className="match-summary-header">
        {match.tournament?._id ? (
          <Link
            to={`/tournaments/${match.tournament._id}`}
            className="summary-tournament-link"
          >
            {tournamentLabel}
          </Link>
        ) : (
          <span>{tournamentLabel}</span>
        )}

        <StatusBadge status={match.status} />
      </div>

      <p className="match-summary-date">
        {formatMatchDate(match.matchDate)}
      </p>

      <div className="match-summary-teams">
        <TeamSummary
          team={match.teamA}
          innings={findInnings(match.teamA)}
        />

        <span className="summary-versus">VS</span>

        <TeamSummary
          team={match.teamB}
          innings={findInnings(match.teamB)}
        />
      </div>

      <div className="match-summary-footer">
        {match.tossWinner && tossDecision && (
          <p>
            {match.tossWinner.name} won the toss and
            elected to {tossDecision}.
          </p>
        )}

        {match.status === 'COMPLETED' ? (
          <p className="summary-result">
            {formatMatchResult(match.result)}
          </p>
        ) : match.status === 'ABANDONED' ? (
          <p>Match abandoned</p>
        ) : match.status === 'SCHEDULED' ? (
          <p>Match yet to begin</p>
        ) : (
          <p className="summary-live">
            Match in progress
          </p>
        )}
      </div>
    </Card>
  );
}

export default MatchSummary;