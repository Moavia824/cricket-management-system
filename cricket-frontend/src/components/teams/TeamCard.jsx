import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';

import Card from '../common/Card';

import './TeamCard.css';

function TeamCard({ team }) {
  return (
    <Card className="team-directory-card">
      <div className="team-directory-avatar">
        {team.shortName || '—'}
      </div>

      <div>
        <h3 className="team-directory-name">
          {team.name}
        </h3>

        <p className="team-directory-short-name">
          {team.shortName}
        </p>
      </div>

      <div className="team-directory-tournament">
        <Trophy size={16} aria-hidden="true" />

        {team.tournament?._id ? (
          <Link to={`/tournaments/${team.tournament._id}`}>
            {team.tournament.name}
          </Link>
        ) : (
          <span>Tournament unavailable</span>
        )}
      </div>

      {team.tournament?.format && (
        <span className="team-directory-format">
          {team.tournament.format}
        </span>
      )}

      <Link
        to={`/teams/${team._id}`}
        className="btn btn--secondary team-details-link"
        aria-label={`View ${team.name}`}
      >
        View Team
      </Link>
    </Card>
  );
}

export default TeamCard;