import { Link } from 'react-router-dom';
import { Trophy, Users, CalendarDays } from 'lucide-react';

import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';

import {
  formatTournamentDate,
} from '../../utils/cricketFormatters';

import './TournamentCard.css';

function TournamentCard({ tournament }) {
  const { matches } = tournament;

  const hasStats =
    matches != null &&
    Number.isInteger(tournament.teamsCount);

  return (
    <Card className="tournament-card">
      <div className="tournament-card-header">
        <div className="tournament-icon">
          <Trophy size={24} aria-hidden="true" />
        </div>

        <StatusBadge status={tournament.status} />
      </div>

      <div>
        <h3 className="tournament-name">
          {tournament.name}
        </h3>

        <p className="tournament-format">
          {tournament.format} · {tournament.overs} overs
        </p>
      </div>

      <div className="tournament-date">
        <CalendarDays size={16} aria-hidden="true" />

        <span>
          {formatTournamentDate(tournament.startDate)}
          {' – '}
          {formatTournamentDate(tournament.endDate)}
        </span>
      </div>

      {hasStats && (
        <>
          <div className="tournament-stats">
            <div className="tournament-stat">
              <Users size={18} aria-hidden="true" />

              <strong>{tournament.teamsCount}</strong>
              <span>Teams</span>
            </div>

            <div className="tournament-stat">
              <strong>{matches.total}</strong>
              <span>Matches</span>
            </div>

            <div className="tournament-stat">
              <strong>{matches.completed}</strong>
              <span>Completed</span>
            </div>
          </div>

          <div className="tournament-card-footer">
            <span>Live: {matches.live}</span>
            <span>Scheduled: {matches.scheduled}</span>

            {matches.abandoned > 0 && (
              <span>Abandoned: {matches.abandoned}</span>
            )}
          </div>
        </>
      )}

      <Link
        to={`/tournaments/${tournament._id}`}
        className="tournament-details-link btn btn--secondary"
        aria-label={`View details for ${tournament.name}`}
      >
        View Details
      </Link>
    </Card>
  );
}

export default TournamentCard;