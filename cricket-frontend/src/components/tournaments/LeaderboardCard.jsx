import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';

import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

function formatLeaderboardValue(value, decimals) {
  if (!Number.isFinite(value)) {
    return '—';
  }

  return value.toFixed(decimals);
}

function LeaderboardCard({
  title,
  players,
  valueKey,
  valueLabel,
  decimals = 0,
  qualification,
}) {
  return (
    <Card className="leaderboard-card">
      <div className="leaderboard-card-header">
        <h3>{title}</h3>

        {qualification && (
          <p className="leaderboard-qualification">
            {qualification}
          </p>
        )}
      </div>

      {players.length === 0 ? (
        <EmptyState
          title="No rankings available"
          message="No qualifying performances recorded yet."
        />
      ) : (
        <ol
          className="leaderboard-list"
          aria-label={title}
        >
          {players.map((player) => (
            <li
              key={player.playerId}
              className="leaderboard-row"
            >
              <span className="leaderboard-rank">
                {player.rank}
              </span>

              <div className="leaderboard-avatar">
                <UserRound size={18} aria-hidden="true" />
              </div>

              <div className="leaderboard-player">
                {player.playerId &&
                player.name !== 'Unknown player' ? (
                  <Link
                    to={`/players/${player.playerId}`}
                    className="leaderboard-player-link"
                  >
                    {player.name}
                  </Link>
                ) : (
                  <span>{player.name}</span>
                )}

                <span className="leaderboard-team">
                  {player.team?.name || 'Unknown team'}
                </span>
              </div>

              <div className="leaderboard-value">
                <strong>
                  {formatLeaderboardValue(
                    player[valueKey],
                    decimals
                  )}
                </strong>

                <span>{valueLabel}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default LeaderboardCard;