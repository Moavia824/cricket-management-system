import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, UserRound } from 'lucide-react';

import usePlayerProfile from '../../hooks/usePlayerProfile';

import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';

import PlayerBattingStats from '../../components/players/PlayerBattingStats';
import PlayerBowlingStats from '../../components/players/PlayerBowlingStats';

import { formatPlayerRole } from '../../utils/cricketFormatters';

import './PlayerDetailsPage.css';

function PlayerProfile({ data }) {
  const { player, batting, bowling } = data;

  return (
    <>
      {/* Player Identity */}

      <Card className="player-profile-header">
        <div className="player-profile-identity">
          <div className="player-profile-avatar">
            <UserRound size={42} aria-hidden="true" />
          </div>

          <div className="player-profile-information">
            <h1>{player.name}</h1>

            <span className="player-role">
              {formatPlayerRole(player.role)}
            </span>

            {player.team?._id && (
              <Link
                to={`/teams/${player.team._id}`}
                className="player-profile-link-text"
              >
                {player.team.name}
              </Link>
            )}

            {player.team?.tournament?._id && (
              <Link
                to={`/tournaments/${player.team.tournament._id}`}
                className="player-profile-link-text"
              >
                {player.team.tournament.name}
              </Link>
            )}
          </div>
        </div>

        <p className="player-stats-note">
          Statistics include completed matches for this
          tournament-specific player record.
        </p>
      </Card>

      {/* Performance Overview */}

      <section className="player-profile-section">
        <h2>Performance Overview</h2>

        <div className="player-overview-grid">
          <StatCard
            label="Completed Matches"
            value={batting.matchesPlayed}
            highlight
          />

          <StatCard
            label="Total Runs"
            value={batting.totalRuns}
            highlight
          />

          <StatCard
            label="Total Wickets"
            value={bowling.totalWickets}
            highlight
          />
        </div>
      </section>

      {/* Detailed Statistics */}

      <PlayerBattingStats stats={batting} />

      <PlayerBowlingStats stats={bowling} />
    </>
  );
}

function PlayerDetailsContent({ playerId }) {
  const {
    data,
    loading,
    error,
    refresh,
  } = usePlayerProfile(playerId);

  return (
    <div className="player-profile-page">

      {/* Navigation */}

      <header className="player-profile-navigation">
        <Link to="/players" className="player-back-link">
          <ArrowLeft size={18} aria-hidden="true" />
          All Players
        </Link>

        <Button
          variant="secondary"
          onClick={refresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </header>

      {/* Profile Content */}

      {loading ? (
        <Loader message="Fetching player statistics..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : data ? (
        <PlayerProfile data={data} />
      ) : null}
    </div>
  );
}

function PlayerDetailsPage() {
  const { playerId } = useParams();

  return (
    <PlayerDetailsContent
      key={playerId}
      playerId={playerId}
    />
  );
}

export default PlayerDetailsPage;