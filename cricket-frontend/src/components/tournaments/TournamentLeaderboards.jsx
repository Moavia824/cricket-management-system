import useTournamentLeaderboards from
  '../../hooks/useTournamentLeaderboards';

import Loader from '../common/Loader';
import ErrorState from '../common/ErrorState';

import LeaderboardCard from './LeaderboardCard';

import './TournamentLeaderboards.css';

function TournamentLeaderboards({ tournamentId }) {
  const {
    data,
    loading,
    error,
    refresh,
  } = useTournamentLeaderboards(tournamentId);

  return (
    <section className="tournament-section">
      <div className="leaderboards-heading">
        <h2>Tournament Leaderboards</h2>

        <p>
          Top 10 players based on completed matches.
        </p>
      </div>

      {loading ? (
        <Loader message="Fetching tournament leaderboards..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={refresh}
        />
      ) : data ? (
        <div className="leaderboards-grid">
          <LeaderboardCard
            title="Most Runs"
            players={data.mostRuns}
            valueKey="runs"
            valueLabel="Runs"
          />

          <LeaderboardCard
            title="Most Wickets"
            players={data.mostWickets}
            valueKey="wickets"
            valueLabel="Wickets"
          />

          <LeaderboardCard
            title="Best Strike Rate"
            players={data.bestStrikeRate}
            valueKey="strikeRate"
            valueLabel="Strike Rate"
            decimals={2}
            qualification={
              `Minimum ${data.qualificationCriteria.minimumBattingBalls} balls faced`
            }
          />

          <LeaderboardCard
            title="Best Economy"
            players={data.bestEconomy}
            valueKey="economyRate"
            valueLabel="Economy"
            decimals={2}
            qualification={
              `Minimum ${data.qualificationCriteria.minimumBowlingBalls} legal balls bowled`
            }
          />
        </div>
      ) : null}
    </section>
  );
}

export default TournamentLeaderboards;