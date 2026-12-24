import { Link } from 'react-router-dom';
import { CalendarDays, Users } from 'lucide-react';

import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';

import { formatMatchDate } from '../../utils/cricketFormatters';

function ScorerMatchCard({ match }) {
  const teamAPlayerCount = match.teamAPlayers?.length || 0;
  const teamBPlayerCount = match.teamBPlayers?.length || 0;

  const hasLineup =
    teamAPlayerCount === 11 &&
    teamBPlayerCount === 11;

  const isLive = match.status === 'LIVE';

  return (
    <Card className="scorer-match-card">
      <div className="scorer-match-card-header">
        <span className="scorer-match-tournament">
          {match.tournament?.name || 'Unknown tournament'}
        </span>

        <StatusBadge status={match.status} />
      </div>

      <div className="scorer-match-teams">
        <div className="scorer-team">
          <div className="scorer-team-avatar">
            {match.teamA?.shortName || 'A'}
          </div>

          <strong>
            {match.teamA?.name || 'Unknown team'}
          </strong>
        </div>

        <span className="scorer-versus">VS</span>

        <div className="scorer-team">
          <div className="scorer-team-avatar">
            {match.teamB?.shortName || 'B'}
          </div>

          <strong>
            {match.teamB?.name || 'Unknown team'}
          </strong>
        </div>
      </div>

      <div className="scorer-match-date">
        <CalendarDays size={16} aria-hidden="true" />

        <span>
          {formatMatchDate(match.matchDate)}
        </span>
      </div>

      <div
        className={`scorer-lineup-status ${
          hasLineup
            ? 'scorer-lineup-status--ready'
            : 'scorer-lineup-status--pending'
        }`}
      >
        <Users size={18} aria-hidden="true" />

        <div>
          <strong>
            {hasLineup
              ? 'Playing XI Configured'
              : 'Playing XI Pending'}
          </strong>

          <p>
            Team A: {teamAPlayerCount}/11
            {' · '}
            Team B: {teamBPlayerCount}/11
          </p>
        </div>
      </div>

      <div className="scorer-match-actions">
        {!hasLineup && (
          <Link
            to={`/admin/matches/${match._id}/lineup`}
            className="btn btn--secondary"
          >
            Review Playing XI
          </Link>
        )}

        <Link
          to={`/scorer/matches/${match._id}`}
          className="btn btn--primary"
        >
          {isLive ? 'Resume Scoring' : 'Match Setup'}
        </Link>
      </div>
    </Card>
  );
}

export default ScorerMatchCard;